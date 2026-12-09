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
import { createScanDeduper, normalizeScanCode } from "./dedupe";
import { type CodeDetector, loadDetector } from "./detector";

export type ScanFeedback = {
	tone: "ok" | "warn" | "error";
	text: string;
	/** Chế độ `single`: giữ camera mở dù không lỗi (vd vừa quét nhãn vị trí, quét tiếp nhãn thùng) */
	keepOpen?: boolean;
};

/**
 * Xử lý một mã. Trả `{tone: "error"}` → giữ dialog mở (quét mã khác). Chế độ `single`: kết quả
 * khác lỗi → đóng dialog.
 */
export type ScanHandler = (
	code: string,
) => Promise<ScanFeedback | undefined> | ScanFeedback | undefined;

type Entry = ScanFeedback & { code: string; at: number };

const DETECT_INTERVAL_MS = 150;
const RECENT_MAX = 8;

/** Bíp + rung khi đọc được mã (trình duyệt không hỗ trợ → bỏ qua) */
function signal(tone: ScanFeedback["tone"]) {
	try {
		navigator.vibrate?.(tone === "error" ? [60, 60, 60] : 80);
	} catch {
		// iOS Safari không có vibrate
	}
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
	} catch {
		// Không phát được âm thanh: bỏ qua
	}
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

/**
 * Quét mã vạch / QR bằng camera (điện thoại, iPad, máy tính) hoặc nhập tay / máy quét cầm tay
 * (gõ mã + Enter). Chống đọc trùng cùng mã trong 2 giây; có đổi camera, đèn flash (nếu máy hỗ
 * trợ) và danh sách mã vừa quét.
 * `mode="multi"`: quét liên tục, dialog không tự đóng (vd đếm cộng dồn theo thùng).
 */
export function ScannerDialog({
	open,
	onOpenChange,
	onScan,
	title = "Quét mã",
	description = "Đưa nhãn thùng / nhãn lô / nhãn vị trí vào khung hình.",
	mode = "single",
	footer,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onScan: ScanHandler;
	title?: React.ReactNode;
	description?: React.ReactNode;
	mode?: "single" | "multi";
	/** Thêm nội dung dưới khung camera (vd công tắc "Cộng dồn") */
	footer?: React.ReactNode;
}) {
	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-lg">
				<DialogHeader>
					<DialogTitle>{title}</DialogTitle>
					<DialogDescription>{description}</DialogDescription>
				</DialogHeader>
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
	const videoRef = useRef<HTMLVideoElement>(null);
	const streamRef = useRef<MediaStream | null>(null);
	const busy = useRef(false);
	const closed = useRef(false);
	const dedupe = useRef(createScanDeduper());
	// Ref: camera không mở lại mỗi lần cha render lại (handler / onDone là hàm mới)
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
	// Máy tính (chuột): focus ô nhập để máy quét cầm tay gõ thẳng vào; điện thoại: không bật bàn phím
	const [finePointer] = useState(
		() => window.matchMedia?.("(pointer: fine)").matches ?? false,
	);

	const handle = useCallback(
		async (raw: string) => {
			const code = normalizeScanCode(raw);
			if (!code || busy.current || closed.current) return;
			busy.current = true;
			setProcessing(true);
			let feedback: ScanFeedback;
			try {
				feedback = (await handlerRef.current(code)) ?? {
					tone: "ok",
					text: "Đã nhận",
				};
			} catch (error) {
				feedback = { tone: "error", text: getErrorMessage(error) };
			}
			signal(feedback.tone);
			setRecent((prev) =>
				[{ ...feedback, code, at: Date.now() }, ...prev].slice(0, RECENT_MAX),
			);
			busy.current = false;
			setProcessing(false);
			if (
				mode === "single" &&
				feedback.tone !== "error" &&
				!feedback.keepOpen
			) {
				closed.current = true;
				doneRef.current();
			}
		},
		[mode],
	);
	const handleRef = useRef(handle);
	handleRef.current = handle;

	// Mở camera (lại) khi đổi thiết bị
	useEffect(() => {
		let cancelled = false;
		let timer: ReturnType<typeof setTimeout> | undefined;
		let detector: CodeDetector | null = null;

		const stop = () => {
			if (timer) clearTimeout(timer);
			for (const track of streamRef.current?.getTracks() ?? []) track.stop();
			streamRef.current = null;
		};

		const loop = async () => {
			const video = videoRef.current;
			if (cancelled || !video || !detector) return;
			if (video.readyState >= 2 && !busy.current) {
				try {
					const codes = await detector.detect(video);
					const now = Date.now();
					for (const c of codes) {
						const code = normalizeScanCode(c.rawValue);
						if (dedupe.current(code, now)) {
							void handleRef.current(code);
							break;
						}
					}
				} catch {
					// Khung hình lỗi (vd đang đổi kích thước): bỏ qua khung này
				}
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
				// Nhãn thiết bị chỉ có sau khi được cấp quyền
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
				{cameraState === "running" && (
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
					void handle(value);
				}}
			>
				<Input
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
									· {formatDateTime(new Date(r.at).toISOString())}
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
