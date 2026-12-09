import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CameraIcon, ScanLineIcon } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import * as z from "zod";
import globalServices from "#/api/global";
import type { PackageScan } from "#/api/lot-api";
import { InfoItem } from "#/components/common/info-item";
import { PageHeader } from "#/components/common/page-header";
import { StatusBadge } from "#/components/common/status-badge";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { Input } from "#/components/ui/input";
import { Skeleton } from "#/components/ui/skeleton";
import { requirePermission } from "#/features/auth/guards";
import { lotKeys } from "#/features/lots/queries";
import { ScannerDialog } from "#/features/scan/scanner-dialog";
import { DocLink } from "#/features/stock-docs/components/doc-link";
import { binPath } from "#/features/stock-docs/components/line-cells";
import { lotStatusMap } from "#/features/stock-docs/constants";
import { getErrorMessage } from "#/lib/form-errors";
import { formatDateTime, formatNumber } from "#/lib/format";
import { formatPartialDate } from "#/lib/partial-date";
import { cn } from "#/lib/utils";

export const Route = createFileRoute("/_adminLayout/packages/scan")({
	validateSearch: z.object({
		code: z.string().max(60).optional().catch(undefined),
	}),
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_VIEW"),
	component: PackageScanPage,
});

const HISTORY_KEY = "erp.package-scan.history";
const HISTORY_MAX = 15;

function readHistory(): string[] {
	try {
		const raw = sessionStorage.getItem(HISTORY_KEY);
		const parsed = raw ? JSON.parse(raw) : [];
		return Array.isArray(parsed)
			? parsed.filter((x) => typeof x === "string")
			: [];
	} catch {
		return [];
	}
}

function writeHistory(history: string[]) {
	try {
		sessionStorage.setItem(HISTORY_KEY, JSON.stringify(history));
	} catch {
		// Trình duyệt chặn storage: lịch sử chỉ sống trong trang
	}
}

/**
 * Quét mã thùng: máy quét (QR / Code128) gõ chuỗi + Enter vào ô nhập → tra thùng và lô.
 * Ô nhập luôn được focus lại sau mỗi lần quét để quét liên tục.
 */
function PackageScanPage() {
	const { code } = Route.useSearch();
	const navigate = Route.useNavigate();
	const inputRef = useRef<HTMLInputElement>(null);
	const [text, setText] = useState("");
	const [cameraOpen, setCameraOpen] = useState(false);
	const [history, setHistory] = useState<string[]>(readHistory);
	const normalized = code?.trim().toUpperCase() ?? "";

	const scan = useQuery({
		queryKey: [...lotKeys.all, "package-scan", normalized],
		queryFn: async () => (await globalServices.packages.scan(normalized)).data,
		enabled: !!normalized,
		retry: false,
	});

	useEffect(() => {
		if (!scan.data) return;
		setHistory((prev) => {
			const next = [
				scan.data.package_code,
				...prev.filter((c) => c !== scan.data.package_code),
			].slice(0, HISTORY_MAX);
			writeHistory(next);
			return next;
		});
	}, [scan.data]);

	const submit = (value: string) => {
		const next = value.trim();
		if (!next) return;
		setText("");
		void navigate({ search: { code: next }, replace: true });
		inputRef.current?.focus();
	};

	return (
		<div className="mx-auto w-full max-w-5xl space-y-6 p-4 md:p-6">
			<PageHeader
				title="Quét mã thùng"
				description="Dùng máy quét mã vạch / QR hoặc nhập tay mã thùng in trên nhãn rồi bấm Enter."
			/>

			<form
				className="flex gap-2"
				onSubmit={(e) => {
					e.preventDefault();
					submit(text);
				}}
			>
				<Input
					ref={inputRef}
					autoFocus
					value={text}
					onChange={(e) => setText(e.target.value)}
					placeholder="VD: LOT2611-0001-003"
					className="h-12 font-mono text-lg"
					aria-label="Mã thùng"
					maxLength={60}
				/>
				<Button type="submit" size="lg" className="h-12">
					<ScanLineIcon />
					Tra cứu
				</Button>
				<Button
					type="button"
					size="lg"
					variant="outline"
					className="h-12"
					aria-label="Quét bằng camera"
					title="Quét bằng camera"
					onClick={() => setCameraOpen(true)}
				>
					<CameraIcon />
				</Button>
			</form>
			<ScannerDialog
				open={cameraOpen}
				onOpenChange={setCameraOpen}
				title="Quét mã thùng"
				description="Đưa nhãn thùng vào khung hình."
				onScan={(scanned) => {
					submit(scanned);
					return undefined;
				}}
			/>

			<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_16rem]">
				<div className="min-w-0">
					{!normalized ? (
						<p className="text-sm text-muted-foreground">Chưa quét mã nào.</p>
					) : scan.isPending ? (
						<Skeleton className="h-64 w-full rounded-2xl" />
					) : scan.isError ? (
						<div className="rounded-2xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
							<span className="font-mono">{normalized}</span>:{" "}
							{getErrorMessage(scan.error, "Không tra được mã thùng")}
						</div>
					) : (
						<ScanResult data={scan.data} />
					)}
				</div>
				<Card>
					<CardHeader>
						<CardTitle className="text-base">Đã quét gần đây</CardTitle>
					</CardHeader>
					<CardContent>
						{history.length === 0 ? (
							<p className="text-xs text-muted-foreground">Trống.</p>
						) : (
							<ul className="space-y-1">
								{history.map((c) => (
									<li key={c}>
										<button
											type="button"
											className={cn(
												"font-mono text-sm hover:underline",
												c === normalized && "font-semibold",
											)}
											onClick={() => submit(c)}
										>
											{c}
										</button>
									</li>
								))}
							</ul>
						)}
					</CardContent>
				</Card>
			</div>
		</div>
	);
}

function ScanResult({ data }: { data: PackageScan }) {
	const lot = data.lot;
	const base = lot.item.base_uom_code;
	return (
		<div className="space-y-4">
			{data.status === "VOID" && (
				<div className="rounded-2xl border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
					Thùng đã bị huỷ{data.void_reason ? `: ${data.void_reason}` : ""} (
					{formatDateTime(data.voided_at)}). Không dùng nhãn này.
				</div>
			)}
			<Card>
				<CardHeader>
					<CardTitle className="flex flex-wrap items-center gap-3">
						<span className="font-mono">{data.package_code}</span>
						<StatusBadge status={lot.status} map={lotStatusMap} />
						{lot.is_expired && <Badge variant="destructive">Hết hạn</Badge>}
					</CardTitle>
					<CardDescription>
						{lot.item.code} — {lot.item.name}
					</CardDescription>
				</CardHeader>
				<CardContent>
					<dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
						<InfoItem label="Lô">
							<Link
								to="/lots/$lotId"
								params={{ lotId: lot.id }}
								className="font-mono hover:underline"
							>
								{lot.lot_code}
							</Link>
						</InfoItem>
						<InfoItem label="Lượng thùng (danh nghĩa)">
							{formatNumber(data.qty_base)} {base}
						</InfoItem>
						<InfoItem label="Tồn cả lô">
							{formatNumber(lot.qty_base)} {base}
						</InfoItem>
						<InfoItem label="Lô NCC">
							{lot.vendor_lot?.vendor_lot_code ?? "—"}
						</InfoItem>
						<InfoItem label="Hạn dùng">
							<span className={cn(lot.is_expired && "text-destructive")}>
								{formatPartialDate(lot.expiry_date)}
							</span>
						</InfoItem>
						<InfoItem label="Nguồn">
							{lot.source ? <DocLink doc={lot.source} /> : "—"}
						</InfoItem>
						<InfoItem label="Nhãn đã in">
							{data.print_count > 0
								? `${data.print_count} lần · ${formatDateTime(data.last_printed_at)}`
								: "Chưa in"}
						</InfoItem>
					</dl>
				</CardContent>
			</Card>
			<Card>
				<CardHeader>
					<CardTitle className="text-base">Lô đang nằm ở</CardTitle>
				</CardHeader>
				<CardContent>
					{lot.balances.length === 0 ? (
						<p className="text-sm text-muted-foreground">Lô đã hết tồn.</p>
					) : (
						<ul className="divide-y text-sm">
							{lot.balances.map((b) => (
								<li
									key={b.bin.id}
									className="flex justify-between gap-3 py-2 first:pt-0 last:pb-0"
								>
									<span>
										<span className="font-mono">{binPath(b.bin)}</span>{" "}
										<span className="text-muted-foreground">{b.bin.name}</span>
									</span>
									<span className="tabular-nums">
										{formatNumber(b.qty_base)} {base}
									</span>
								</li>
							))}
						</ul>
					)}
				</CardContent>
			</Card>
		</div>
	);
}
