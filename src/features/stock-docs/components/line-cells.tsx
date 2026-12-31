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
import { nameFloor } from "#/lib/name-floor";
import { formatPartialDate } from "#/lib/partial-date";
import { cn } from "#/lib/utils";
import { lotStatusMap } from "../constants";

type VendorItemNames = {
	vendor_item_code: string | null;
	vendor_item_name: string | null;
};

export function VendorItemNote({
	vendor_item_code: code,
	vendor_item_name: name,
}: VendorItemNames) {
	if (!code && !name) return null;
	return (
		<div className="max-w-96 text-xs text-muted-foreground">
			NCC gọi: {code && <span className="font-mono">{code}</span>}
			{code && name && " · "}
			{name}
		</div>
	);
}

export function ItemCell({
	item,
	notes,
	vendorItem,
	oneLine,
}: {
	item: Pick<ItemRef, "code" | "name">;
	notes?: string | null;
	oneLine?: boolean;
	vendorItem?: VendorItemNames;
}) {
	return (
		<div
			style={nameFloor(item.name)}
			className="min-w-0 whitespace-normal wrap-break-word in-[td]:min-w-(--name-floor)"
		>
			<div
				className={cn("font-medium", oneLine && "md:truncate")}
				title={oneLine ? item.name : undefined}
			>
				{item.name}
			</div>
			<div className="font-mono text-xs text-muted-foreground">{item.code}</div>
			{vendorItem && <VendorItemNote {...vendorItem} />}
			{notes && (
				<div
					className="line-clamp-2 max-w-96 text-xs text-muted-foreground"
					title={notes}
				>
					{notes}
				</div>
			)}
		</div>
	);
}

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
				{vendorLot.origin && ` · ${vendorLot.origin}`}
				{!vendorLot.has_coa && " · chưa COA"}
			</div>
		</div>
	);
}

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

export function LotCell({
	lot,
}: {
	lot: Pick<
		LotSummary,
		"id" | "lot_code" | "status" | "expiry_date" | "is_expired"
	>;
}) {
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
