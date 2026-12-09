import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { FactoryIcon } from "lucide-react";
import { useState } from "react";
import type {
	LotDetail,
	LotTrace,
	TraceDirection,
	TraceLot,
	TraceProductionOrder,
} from "#/api/lot-api";
import { StatusBadge } from "#/components/common/status-badge";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { Skeleton } from "#/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { DocLink } from "#/features/stock-docs/components/doc-link";
import { binPath } from "#/features/stock-docs/components/line-cells";
import { lotStatusMap } from "#/features/stock-docs/constants";
import { getErrorMessage } from "#/lib/form-errors";
import { formatDate, formatDateTime, formatNumber } from "#/lib/format";
import { formatPartialDate } from "#/lib/partial-date";
import { cn } from "#/lib/utils";
import { lotTraceQueryOptions } from "../queries";

/**
 * Truy xuất nguồn gốc. Ngược: lô này được làm từ những lô nào (tới lô mua vào + NCC, hoá đơn).
 * Xuôi: lô này đã đi vào lệnh sản xuất / lô thành phẩm nào, xuất cho ai, còn tồn ở đâu.
 */
export function LotTraceTab({ lot }: { lot: LotDetail }) {
	const [direction, setDirection] = useState<TraceDirection>("backward");
	const trace = useQuery(lotTraceQueryOptions(lot.id, direction));

	return (
		<Card>
			<CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
				<div className="space-y-1.5">
					<CardTitle>Truy xuất nguồn gốc</CardTitle>
					<CardDescription>
						{direction === "backward"
							? "Lô này được làm từ những lô nào, mua của ai."
							: "Lô này đã dùng cho lệnh sản xuất nào, xuất cho ai, còn tồn ở đâu."}
					</CardDescription>
				</div>
				<Tabs
					value={direction}
					onValueChange={(v) => setDirection(v as TraceDirection)}
				>
					<TabsList>
						<TabsTrigger value="backward">Truy ngược</TabsTrigger>
						<TabsTrigger value="forward">Truy xuôi</TabsTrigger>
					</TabsList>
				</Tabs>
			</CardHeader>
			<CardContent className="space-y-4">
				{trace.isPending ? (
					<div className="space-y-2">
						<Skeleton className="h-16 w-full" />
						<Skeleton className="ml-8 h-16 w-[calc(100%-2rem)]" />
					</div>
				) : trace.isError ? (
					<p className="text-sm text-destructive">
						{getErrorMessage(trace.error, "Không tải được dữ liệu truy xuất")}
					</p>
				) : (
					<>
						{trace.data.truncated && (
							<div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
								Chuỗi truy xuất quá dài (hơn 10 cấp hoặc 1000 lô) nên đã bị cắt
								bớt. Mở chi tiết lô ở cấp sâu nhất để truy tiếp.
							</div>
						)}
						<TraceTree trace={trace.data} rootId={lot.id} />
					</>
				)}
			</CardContent>
		</Card>
	);
}

/** Cây truy xuất; không có `rootId` → mọi lô gốc (depth 0), vd các mẻ của một số lô thị trường */
export function TraceTree({
	trace,
	rootId,
}: {
	trace: LotTrace;
	rootId?: string;
}) {
	const lots = new Map(trace.lots.map((l) => [l.id, l]));
	const orders = new Map(trace.production_orders.map((o) => [o.id, o]));
	const backward = trace.direction === "backward";

	/** Con của một lô: nhóm theo lệnh sản xuất → các lô ở phía bên kia của lệnh */
	const childrenOf = (lotId: string) => {
		const links = trace.links.filter((link) =>
			backward ? link.output_lot_id === lotId : link.input_lot_id === lotId,
		);
		const byOrder = new Map<string, typeof links>();
		for (const link of links)
			byOrder.set(link.production_order_id, [
				...(byOrder.get(link.production_order_id) ?? []),
				link,
			]);
		return [...byOrder.entries()].map(([orderId, orderLinks]) => ({
			order: orders.get(orderId),
			orderId,
			lots: orderLinks.map((link) => ({
				lot: lots.get(
					(backward ? link.input_lot_id : link.output_lot_id) ?? "",
				),
				qty: link.qty_base,
			})),
		}));
	};

	const renderLot = (
		lot: TraceLot,
		visited: Set<string>,
		usedQty?: string,
	): React.ReactNode => {
		const seen = visited.has(lot.id);
		const nextVisited = new Set(visited).add(lot.id);
		const groups = seen ? [] : childrenOf(lot.id);
		return (
			<li key={lot.id}>
				<LotNode lot={lot} usedQty={usedQty} backward={backward} />
				{groups.length > 0 && (
					<ul className="mt-2 ml-4 space-y-2 border-l pl-4">
						{groups.map((group) => (
							<li key={group.orderId}>
								<OrderNode order={group.order} />
								<ul className="mt-2 ml-4 space-y-2 border-l pl-4">
									{group.lots.map(({ lot: child, qty }, i) =>
										child ? (
											renderLot(child, nextVisited, qty)
										) : (
											<li
												// biome-ignore lint/suspicious/noArrayIndexKey: lô chưa có (lệnh chưa hoàn thành)
												key={i}
												className="text-xs text-muted-foreground"
											>
												Lệnh chưa hoàn thành — chưa có lô thành phẩm.
											</li>
										),
									)}
								</ul>
							</li>
						))}
					</ul>
				)}
			</li>
		);
	};

	const roots = rootId
		? [lots.get(rootId) ?? trace.lots[0]].filter((l) => !!l)
		: trace.lots.filter((l) => l.depth === 0);
	if (roots.length === 0)
		return <p className="text-sm text-muted-foreground">Không có dữ liệu.</p>;
	return (
		<ul className="space-y-2">{roots.map((r) => renderLot(r, new Set()))}</ul>
	);
}

function OrderNode({ order }: { order?: TraceProductionOrder }) {
	if (!order) return null;
	return (
		<div className="flex flex-wrap items-center gap-2 text-sm">
			<FactoryIcon className="size-4 text-muted-foreground" />
			<Link
				to="/production-orders/$orderId"
				params={{ orderId: order.id }}
				className="font-mono hover:underline"
			>
				{order.order_number}
			</Link>
			<span className="text-muted-foreground">
				Mẻ {order.batch_no} · {order.item.code}
				{order.completed_at &&
					` · Hoàn thành ${formatDateTime(order.completed_at)}`}
			</span>
		</div>
	);
}

function LotNode({
	lot,
	usedQty,
	backward,
}: {
	lot: TraceLot;
	usedQty?: string;
	backward: boolean;
}) {
	const base = lot.item.base_uom_code;
	return (
		<div
			className={cn(
				"rounded-2xl border p-3 text-sm",
				lot.depth === 0 && "border-primary/40 bg-primary/5",
			)}
		>
			<div className="flex flex-wrap items-center gap-2">
				<Link
					to="/lots/$lotId"
					params={{ lotId: lot.id }}
					className="font-mono font-medium hover:underline"
				>
					{lot.lot_code}
				</Link>
				<StatusBadge status={lot.status} map={lotStatusMap} />
				{lot.market_lot_code && (
					<span className="rounded-md bg-muted px-1.5 font-mono text-xs">
						Lô TT {lot.market_lot_code}
					</span>
				)}
				<span className="truncate text-muted-foreground">
					{lot.item.code} — {lot.item.name}
				</span>
			</div>
			<div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-muted-foreground">
				{usedQty && (
					<span>
						{backward ? "Đã dùng" : "Dùng vào lệnh"} {formatNumber(usedQty)}{" "}
						{base}
					</span>
				)}
				<span>
					Tồn {formatNumber(lot.qty_base)} {base}
				</span>
				<span className={cn(lot.is_expired && "text-destructive")}>
					HSD {formatPartialDate(lot.expiry_date)}
				</span>
				{lot.mfg_date && <span>NSX {formatDate(lot.mfg_date)}</span>}
				{lot.vendor_lot && <span>Lô NCC {lot.vendor_lot.vendor_lot_code}</span>}
				{lot.source && (
					<span>
						Nguồn: <DocLink doc={lot.source} />
					</span>
				)}
			</div>
			{lot.receipt && (
				<div className="mt-1 text-xs">
					Mua của{" "}
					<span className="font-medium">
						{lot.receipt.vendor
							? `${lot.receipt.vendor.code} — ${lot.receipt.vendor.name}`
							: (lot.receipt.seller_name ?? "—")}
					</span>
					{lot.receipt.invoice_no &&
						` · HĐ ${lot.receipt.invoice_no}${lot.receipt.invoice_date ? ` (${formatDate(lot.receipt.invoice_date)})` : ""}`}
					{lot.receipt.purchase_order && (
						<>
							{" · "}
							<Link
								to="/purchase-orders/$poId"
								params={{ poId: lot.receipt.purchase_order.id }}
								className="font-mono hover:underline"
							>
								{lot.receipt.purchase_order.po_number}
							</Link>
						</>
					)}
				</div>
			)}
			{lot.distributions && lot.distributions.length > 0 && (
				<ul className="mt-2 space-y-0.5 text-xs">
					{lot.distributions.map((d) => (
						<li key={`${d.issue.id}-${d.issued_at}`}>
							Xuất <DocLink doc={d.issue} showKind={false} />{" "}
							{formatNumber(d.qty_base)} {base}
							{(d.vendor || d.counterparty) &&
								` cho ${d.vendor ? d.vendor.name : d.counterparty}`}{" "}
							· {formatDateTime(d.issued_at)}
						</li>
					))}
				</ul>
			)}
			{lot.balances && lot.balances.length > 0 && (
				<div className="mt-1 text-xs text-muted-foreground">
					Còn tồn:{" "}
					{lot.balances
						.map((b) => `${binPath(b.bin)} ${formatNumber(b.qty_base)}`)
						.join(" · ")}
				</div>
			)}
		</div>
	);
}
