import { useQueryClient } from "@tanstack/react-query";
import {
	CameraOffIcon,
	CheckCircle2Icon,
	CircleAlertIcon,
	FlashlightIcon,
	FlashlightOffIcon,
	KeyboardIcon,
	SwitchCameraIcon,
	TriangleAlertIcon,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ScanResult } from "#/api/lot-api";
import { Button } from "#/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "#/components/ui/dialog";
import { Input } from "#/components/ui/input";
import { Spinner } from "#/components/ui/spinner";
import { getErrorMessage } from "#/lib/form-errors";
import { formatDateTime } from "#/lib/format";
import { cn } from "#/lib/utils";
import { CodeOverlay } from "./code-overlay";
import { createScanDeduper, normalizeScanCode } from "./dedupe";
import { type CodeDetector, loadDetector } from "./detector";
import { scanSubject } from "./prefill";
import { type ScanError, ScanErrorPanel } from "./scan-error-panel";
import {
	type CodeKind,
	codeKindLabels,
	type TrackedCode,
	trackCode,
} from "./tracking";
import { scanKeys } from "./use-scan-resolver";

export type ScanFeedback = {
	tone: "ok" | "warn" | "error";
	text: string;
	title?: string;
	keepOpen?: boolean;
};

export type ScanHandler = (
	code: string,
) => Promise<ScanFeedback | undefined> | ScanFeedback | undefined;

type ScanVia = CodeKind | "manual";

type Entry = ScanFeedback & { code: string; via: ScanVia; at: number };

const viaLabels: Record<ScanVia, string> = {
	...codeKindLabels,
	manual: "Nhập tay",
};

const DETECT_INTERVAL_MS = 150;
const RECENT_MAX = 8;
const HOLD_MS = 500;
const TRACK_LINGER_MS = 400;

function signal(tone: ScanFeedback["tone"]) {
	try {
		navigator.vibrate?.(tone === "error" ? [60, 60, 60] : 80);
	} catch {}
	try {
		const Ctx =
			window.AudioContext ??
			(window as { webkitAudioContext?: typeof AudioContext })
				.webkitAudioContext;
		if (!Ctx) return;
		const ctx = new Ctx();
		const osc = ctx.createOscillator();
		const gain = ctx.createGain();
		osc.frequency.value = tone === "error" ? 220 : tone === "warn" ? 520 : 880;
		gain.gain.value = 0.08;
		osc.connect(gain).connect(ctx.destination);
		osc.start();
		osc.stop(ctx.currentTime + 0.12);
		osc.onended = () => void ctx.close();
	} catch {}
}

function cameraError(error: unknown) {
	if (!window.isSecureContext)
		return "Camera chỉ chạy trên HTTPS hoặc localhost. Dùng ô nhập tay / máy quét cầm tay.";
	const name = error instanceof DOMException ? error.name : "";
	if (name === "NotAllowedError" || name === "SecurityError")
		return "Chưa cho phép dùng camera. Mở quyền camera cho trang này trong cài đặt trình duyệt.";
	if (name === "NotFoundError" || name === "OverconstrainedError")
		return "Không tìm thấy camera trên thiết bị.";
	if (name === "NotReadableError")
		return "Camera đang được ứng dụng khác dùng.";
	return getErrorMessage(error, "Không mở được camera");
}

type TorchCapabilities = MediaTrackCapabilities & { torch?: boolean };

export function ScannerDialog({
	open,
	onOpenChange,
	onScan,
	title = "Quét mã",
	description = "Đưa nhãn thùng / nhãn lô / nhãn vị trí vào khung hình.",
	mode = "single",
	toolbar,
	footer,
	finalFocus,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onScan: ScanHandler;
	title?: React.ReactNode;
	description?: React.ReactNode;
	mode?: "single" | "multi";
	toolbar?: React.ReactNode;
	footer?: React.ReactNode;
	finalFocus?: React.ComponentProps<typeof DialogContent>["finalFocus"];
}) {
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-lg" finalFocus={finalFocus}>
				<DialogHeader>
					<DialogTitle>{title}</DialogTitle>
					<DialogDescription>{description}</DialogDescription>
				</DialogHeader>
				{toolbar}
				{open && (
					<ScannerBody
						onScan={onScan}
						mode={mode}
						onDone={() => onOpenChange(false)}
					/>
				)}
				{footer}
			</DialogContent>
		</Dialog>
	);
}

function ScannerBody({
	onScan,
	mode,
	onDone,
}: {
	onScan: ScanHandler;
	mode: "single" | "multi";
	onDone: () => void;
}) {
	const queryClient = useQueryClient();
	const videoRef = useRef<HTMLVideoElement>(null);
	const inputRef = useRef<HTMLInputElement>(null);
	const streamRef = useRef<MediaStream | null>(null);
	const busy = useRef(false);
	const closed = useRef(false);
	const stoppedAt = useRef<number>(undefined);
	const stoppedMs = useRef(0);
	const dedupe = useRef(createScanDeduper());
	const handlerRef = useRef(onScan);
	handlerRef.current = onScan;
	const doneRef = useRef(onDone);
	doneRef.current = onDone;

	const [cameraState, setCameraState] = useState<
		"starting" | "running" | "error"
	>("starting");
	const [cameraMessage, setCameraMessage] = useState("");
	const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
	const [deviceId, setDeviceId] = useState<string>();
	const [torch, setTorch] = useState<{ supported: boolean; on: boolean }>({
		supported: false,
		on: false,
	});
	const [manual, setManual] = useState("");
	const [processing, setProcessing] = useState(false);
	const [recent, setRecent] = useState<Entry[]>([]);
	const [tracked, setTracked] = useState<TrackedCode[]>([]);
	const [accepted, setAccepted] = useState<string>();
	const [rejected, setRejected] = useState<ScanError>();
	const [finePointer] = useState(
		() => window.matchMedia?.("(pointer: fine)").matches ?? false,
	);

	const reject = useCallback(
		(code: string, feedback: ScanFeedback) => {
			const found = queryClient.getQueryData<ScanResult>(scanKeys.code(code));
			stoppedAt.current ??= Date.now();
			videoRef.current?.pause();
			setRejected({
				code,
				title: feedback.title ?? "Không dùng được mã này",
				text: feedback.text,
				subject: found && scanSubject(found),
			});
			if (finePointer) inputRef.current?.focus();
		},
		[queryClient, finePointer],
	);

	const resume = useCallback(() => {
		if (stoppedAt.current) stoppedMs.current += Date.now() - stoppedAt.current;
		stoppedAt.current = undefined;
		setRejected(undefined);
		setAccepted(undefined);
		videoRef.current?.play().catch(() => undefined);
		if (finePointer) inputRef.current?.focus();
	}, [finePointer]);

	const handle = useCallback(
		async (raw: string, via: ScanVia) => {
			const code = normalizeScanCode(raw);
			if (!code || busy.current || closed.current) return;
			busy.current = true;
			const hold = via !== "manual" && mode === "single";
			setRejected(undefined);
			setAccepted(via === "manual" ? undefined : `${via}:${code}`);
			if (hold) {
				videoRef.current?.pause();
				await new Promise((resolve) => setTimeout(resolve, HOLD_MS));
				if (closed.current) return;
			}
			setProcessing(true);
			let feedback: ScanFeedback;
			try {
				feedback = (await handlerRef.current(code)) ?? {
					tone: "ok",
					text: "Đã nhận",
				};
			} catch (error) {
				feedback = {
					tone: "error",
					title: "Không nhận được mã này",
					text: getErrorMessage(error),
				};
			}
			signal(feedback.tone);
			setRecent((prev) =>
				[{ ...feedback, code, via, at: Date.now() }, ...prev].slice(
					0,
					RECENT_MAX,
				),
			);
			busy.current = false;
			setProcessing(false);
			if (feedback.tone === "error") {
				reject(code, feedback);
				return;
			}
			if (mode === "single" && !feedback.keepOpen) {
				closed.current = true;
				doneRef.current();
				return;
			}
			resume();
		},
		[mode, reject, resume],
	);
	const handleRef = useRef(handle);
	handleRef.current = handle;

	useEffect(() => {
		let cancelled = false;
		let timer: ReturnType<typeof setTimeout> | undefined;
		let detector: CodeDetector | null = null;
		let seenAt = 0;

		const stop = () => {
			if (timer) clearTimeout(timer);
			for (const track of streamRef.current?.getTracks() ?? []) track.stop();
			streamRef.current = null;
		};

		const loop = async () => {
			const video = videoRef.current;
			if (cancelled || !video || !detector) return;
			if (video.readyState >= 2 && !video.paused && !stoppedAt.current) {
				try {
					const codes = await detector.detect(video);
					if (cancelled) return;
					const now = Date.now();
					const next = codes.flatMap((c, i) => {
						const code = normalizeScanCode(c.rawValue);
						return code
							? trackCode(
									c,
									code,
									i,
									{ width: video.videoWidth, height: video.videoHeight },
									{ width: video.clientWidth, height: video.clientHeight },
								)
							: [];
					});
					if (next.length > 0) {
						seenAt = now;
						setTracked(next);
					} else if (now - seenAt > TRACK_LINGER_MS) {
						setTracked((prev) => (prev.length > 0 ? [] : prev));
					}
					const code = dedupe.current(
						next.map((c) => c.code),
						now - stoppedMs.current,
						!busy.current,
					);
					const fresh = code && next.find((c) => c.code === code);
					if (fresh) void handleRef.current(fresh.code, fresh.kind);
				} catch {}
			}
			if (!cancelled) timer = setTimeout(loop, DETECT_INTERVAL_MS);
		};

		(async () => {
			setCameraState("starting");
			try {
				if (!navigator.mediaDevices?.getUserMedia)
					throw new DOMException("insecure", "SecurityError");
				const [stream, loaded] = await Promise.all([
					navigator.mediaDevices.getUserMedia({
						audio: false,
						video: deviceId
							? { deviceId: { exact: deviceId } }
							: {
									facingMode: { ideal: "environment" },
									width: { ideal: 1280 },
									height: { ideal: 720 },
								},
					}),
					loadDetector(),
				]);
				if (cancelled) {
					for (const track of stream.getTracks()) track.stop();
					return;
				}
				detector = loaded;
				streamRef.current = stream;
				const video = videoRef.current;
				if (video) {
					video.srcObject = stream;
					await video.play().catch(() => undefined);
				}
				const track = stream.getVideoTracks()[0];
				const caps = track?.getCapabilities?.() as
					| TorchCapabilities
					| undefined;
				setTorch({ supported: !!caps?.torch, on: false });
				const all = await navigator.mediaDevices.enumerateDevices();
				if (!cancelled) setDevices(all.filter((d) => d.kind === "videoinput"));
				setCameraState("running");
				void loop();
			} catch (error) {
				if (cancelled) return;
				stop();
				setCameraState("error");
				setCameraMessage(cameraError(error));
			}
		})();

		return () => {
			cancelled = true;
			stop();
		};
	}, [deviceId]);

	useEffect(
		() => () => {
			closed.current = true;
		},
		[],
	);

	const switchCamera = () => {
		if (devices.length < 2) return;
		const currentId =
			deviceId ??
			streamRef.current?.getVideoTracks()[0]?.getSettings().deviceId;
		const index = devices.findIndex((d) => d.deviceId === currentId);
		setDeviceId(devices[(index + 1) % devices.length]?.deviceId);
	};

	const toggleTorch = async () => {
		const track = streamRef.current?.getVideoTracks()[0];
		if (!track) return;
		const on = !torch.on;
		try {
			await track.applyConstraints({
				advanced: [{ torch: on } as MediaTrackConstraintSet],
			});
			setTorch((t) => ({ ...t, on }));
		} catch {
			setTorch({ supported: false, on: false });
		}
	};

	return (
		<div className="space-y-3">
			<div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-black">
				<video
					ref={videoRef}
					className={cn(
						"size-full object-cover",
						cameraState !== "running" && "invisible",
					)}
					muted
					playsInline
					autoPlay
				/>
				{cameraState === "running" && (
					<div className="pointer-events-none absolute inset-[15%_10%] rounded-xl border-2 border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
				)}
				{cameraState === "running" && (
					<CodeOverlay
						codes={tracked}
						accepted={accepted}
						rejected={!!rejected}
					/>
				)}
				{cameraState === "starting" && (
					<div className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-white/80">
						<Spinner />
						Đang mở camera...
					</div>
				)}
				{cameraState === "error" && (
					<div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center text-sm text-white/90">
						<CameraOffIcon className="size-8" />
						{cameraMessage}
					</div>
				)}
				{processing && (
					<div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-2 bg-black/60 py-2 text-sm text-white">
						<Spinner />
						Đang tra mã...
					</div>
				)}
				{rejected && <ScanErrorPanel error={rejected} onContinue={resume} />}
				{cameraState === "running" && !rejected && (
					<div className="absolute top-2 right-2 flex gap-2">
						{devices.length > 1 && (
							<Button
								type="button"
								size="icon"
								variant="secondary"
								aria-label="Đổi camera"
								title="Đổi camera"
								onClick={switchCamera}
							>
								<SwitchCameraIcon />
							</Button>
						)}
						{torch.supported && (
							<Button
								type="button"
								size="icon"
								variant="secondary"
								aria-label={torch.on ? "Tắt đèn" : "Bật đèn"}
								title={torch.on ? "Tắt đèn" : "Bật đèn"}
								onClick={toggleTorch}
							>
								{torch.on ? <FlashlightOffIcon /> : <FlashlightIcon />}
							</Button>
						)}
					</div>
				)}
			</div>

			<form
				className="flex gap-2"
				onSubmit={(e) => {
					e.preventDefault();
					const value = manual;
					setManual("");
					void handle(value, "manual");
				}}
			>
				<Input
					ref={inputRef}
					value={manual}
					onChange={(e) => setManual(e.target.value)}
					autoFocus={finePointer || cameraState === "error"}
					placeholder="Nhập tay / máy quét cầm tay + Enter"
					className="font-mono"
					aria-label="Mã quét"
					maxLength={160}
					autoCapitalize="characters"
					autoComplete="off"
					spellCheck={false}
				/>
				<Button
					type="submit"
					variant="outline"
					disabled={!manual.trim() || processing}
				>
					<KeyboardIcon />
					Nhận
				</Button>
			</form>

			{recent.length > 0 && (
				<ul className="max-h-40 space-y-1 overflow-y-auto text-sm">
					{recent.map((r) => (
						<li key={`${r.code}-${r.at}`} className="flex items-start gap-2">
							{r.tone === "ok" ? (
								<CheckCircle2Icon className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
							) : r.tone === "warn" ? (
								<TriangleAlertIcon className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
							) : (
								<CircleAlertIcon className="mt-0.5 size-4 shrink-0 text-destructive" />
							)}
							<div className="min-w-0">
								<span className="font-mono">{r.code}</span>
								<span className="text-muted-foreground">
									{" "}
									· {viaLabels[r.via]} ·{" "}
									{formatDateTime(new Date(r.at).toISOString())}
								</span>
								<div
									className={cn(
										"text-xs",
										r.tone === "error"
											? "text-destructive"
											: "text-muted-foreground",
									)}
								>
									{r.text}
								</div>
							</div>
						</li>
					))}
				</ul>
			)}
		</div>
	);
}
