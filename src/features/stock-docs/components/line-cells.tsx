import { Link } from "@tanstack/react-router";
import type {
	ItemRef,
	LotStatus,
	LotSummary,
	StockBin,
	VendorLotRef,
} from "#/api/stock-types";
import { StatusBadge } from "#/components/common/status-badge";
import { formatNumber } from "#/lib/format";
import { formatPartialDate } from "#/lib/partial-date";
import { cn } from "#/lib/utils";
import { lotStatusMap } from "../constants";

/** Ô hàng hoá: tên + mã (+ ghi chú dòng) */
export function ItemCell({
	item,
	notes,
}: {
	item: Pick<ItemRef, "code" | "name">;
	notes?: string | null;
}) {
	return (
		<div className="min-w-0 max-w-72">
			<div className="truncate font-medium" title={item.name}>
				{item.name}
			</div>
			<div className="font-mono text-xs text-muted-foreground">{item.code}</div>
			{notes && (
				<div className="truncate text-xs text-muted-foreground" title={notes}>
					{notes}
				</div>
			)}
		</div>
	);
}

/** Đường dẫn vị trí `KHO/KHU/VỊ TRÍ` */
export const binPath = (bin: {
	code: string;
	zone: { code: string };
	location: { code: string };
}) => `${bin.location.code}/${bin.zone.code}/${bin.code}`;

export function BinCell({ bin }: { bin: StockBin }) {
	return (
		<div className="min-w-0">
			<div className="font-mono text-xs whitespace-nowrap">{binPath(bin)}</div>
			<div className="truncate text-xs text-muted-foreground">
				{bin.name}
				{!bin.is_usable && " (đã tắt)"}
			</div>
		</div>
	);
}

/** Số lượng theo đơn vị nhập, kèm quy đổi về đơn vị cơ sở khi khác */
export function QtyCell({
	qty,
	uomCode,
	qtyBase,
	baseUomCode,
}: {
	qty: string;
	uomCode: string;
	qtyBase?: string;
	baseUomCode?: string;
}) {
	return (
		<div className="whitespace-nowrap">
			{formatNumber(qty)} {uomCode}
			{qtyBase && baseUomCode && baseUomCode !== uomCode && (
				<div className="text-xs text-muted-foreground">
					= {formatNumber(qtyBase)} {baseUomCode}
				</div>
			)}
		</div>
	);
}

export function VendorLotCell({
	vendorLot,
}: {
	vendorLot: VendorLotRef | null;
}) {
	if (!vendorLot) return <span className="text-muted-foreground">—</span>;
	return (
		<div className="min-w-0">
			<Link
				to="/vendor-lots/$vendorLotId"
				params={{ vendorLotId: vendorLot.id }}
				className="font-mono text-xs hover:underline"
				onClick={(e) => e.stopPropagation()}
			>
				{vendorLot.vendor_lot_code}
			</Link>
			<div className="text-xs whitespace-nowrap text-muted-foreground">
				HSD {formatPartialDate(vendorLot.expiry_date)}
				{!vendorLot.has_coa && " · chưa COA"}
			</div>
		</div>
	);
}

/** Lô sinh ra / gắn với dòng phiếu: link sang chi tiết lô (+ trạng thái QC) */
export function LotLink({
	lot,
	status,
}: {
	lot: { id: string; lot_code: string };
	status?: LotStatus;
}) {
	return (
		<div className="flex flex-col items-start gap-1">
			<Link
				to="/lots/$lotId"
				params={{ lotId: lot.id }}
				className="font-mono text-xs hover:underline"
				onClick={(e) => e.stopPropagation()}
			>
				{lot.lot_code}
			</Link>
			{status && <StatusBadge status={status} map={lotStatusMap} />}
		</div>
	);
}

/** Lô của dòng phiếu: mã (link) + trạng thái QC + hạn dùng (đỏ nếu đã hết hạn) */
export function LotCell({ lot }: { lot: LotSummary }) {
	return (
		<div className="flex flex-col items-start gap-1">
			<LotLink lot={lot} status={lot.status} />
			{lot.expiry_date && (
				<span
					className={cn(
						"text-xs whitespace-nowrap",
						lot.is_expired ? "text-destructive" : "text-muted-foreground",
					)}
				>
					HSD {formatPartialDate(lot.expiry_date)}
				</span>
			)}
		</div>
	);
}

/** Lượng chênh có dấu, xanh = tăng, đỏ = giảm */
export function DeltaQty({ delta, uom }: { delta: string; uom: string }) {
	const negative = delta.trim().startsWith("-");
	return (
		<span
			className={cn(
				"whitespace-nowrap tabular-nums",
				negative
					? "text-destructive"
					: "text-emerald-700 dark:text-emerald-400",
			)}
		>
			{negative ? "−" : "+"}
			{formatNumber(negative ? delta.trim().slice(1) : delta)} {uom}
		</span>
	);
}
