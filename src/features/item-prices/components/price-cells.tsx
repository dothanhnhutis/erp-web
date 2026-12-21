import type { PriceUnit, PurchasePoint } from "#/api/item-price-api";
import { formatDate, formatNumber, formatPrice } from "#/lib/format";
import { withVatPct } from "../vat";

export function UnitPrice({
	value,
	unit,
	currency = "VND",
}: {
	value: string | number | null | undefined;
	unit: PriceUnit;
	currency?: string;
}) {
	if (value == null) return <span className="text-muted-foreground">—</span>;
	return (
		<span className="whitespace-nowrap">
			{formatPrice(value, currency, currency === "VND" ? 2 : 4)}
			<span className="text-xs text-muted-foreground"> /{unit.code}</span>
		</span>
	);
}

export function PointPrice({
	point,
	unit,
	withVat,
}: {
	point: PurchasePoint;
	unit: PriceUnit;
	withVat: boolean;
}) {
	const foreign = point.currency !== "VND";
	const original = withVat
		? withVatPct(point.unit_price, point.vat_rate_pct)
		: point.unit_price;
	return (
		<div className="space-y-0.5">
			<div className="font-medium">
				<UnitPrice
					value={withVat ? point.unit_price_vnd_with_vat : point.unit_price_vnd}
					unit={unit}
				/>
			</div>
			{foreign && (
				<div className="text-xs text-muted-foreground">
					<UnitPrice value={original} unit={unit} currency={point.currency} /> ×{" "}
					{formatNumber(point.exchange_rate)}
				</div>
			)}
			<div className="text-xs text-muted-foreground">
				VAT {formatNumber(point.vat_rate_pct)}%
			</div>
		</div>
	);
}

export function PointSource({ point }: { point: PurchasePoint }) {
	return (
		<div className="min-w-0 space-y-0.5">
			<div className="whitespace-nowrap">{formatDate(point.received_at)}</div>
			<div
				className="truncate text-xs text-muted-foreground"
				title={point.vendor?.name ?? point.seller_name ?? undefined}
			>
				{point.vendor
					? `${point.vendor.code} · ${point.vendor.name}`
					: (point.seller_name ?? "—")}
			</div>
			<div className="font-mono text-xs text-muted-foreground">
				{point.gr_number}
				{point.purchase_order && ` · ${point.purchase_order.po_number}`}
			</div>
		</div>
	);
}
