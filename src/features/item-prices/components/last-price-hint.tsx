import { useQuery } from "@tanstack/react-query";
import { HistoryIcon } from "lucide-react";
import type { LastOrderPrice } from "#/api/item-price-api";
import { Button } from "#/components/ui/button";
import { formatDate, formatNumber, formatPrice } from "#/lib/format";
import { lastOrderPriceQueryOptions } from "../queries";

export function LastPriceHint({
	itemId,
	vendorId,
	currency,
	onUse,
}: {
	itemId: string | undefined;
	vendorId: string;
	currency: string;
	onUse: (price: LastOrderPrice) => void;
}) {
	const last = useQuery({
		...lastOrderPriceQueryOptions(itemId ?? "", vendorId),
		enabled: !!itemId,
	});
	if (!itemId || !last.data) return null;
	const p = last.data;
	return (
		<div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-dashed px-4 py-2 text-sm">
			<div className="flex min-w-0 items-center gap-2">
				<HistoryIcon className="size-4 shrink-0 text-muted-foreground" />
				<span className="text-muted-foreground">
					Giá lần trước ({p.po_number}, {formatDate(p.order_date)}):
				</span>
				<span className="font-medium whitespace-nowrap">
					{formatPrice(p.unit_price, p.currency)} / {p.uom_code}
				</span>
				<span className="text-muted-foreground">
					VAT {formatNumber(p.vat_rate_pct)}%
				</span>
			</div>
			{p.currency === currency && (
				<Button
					type="button"
					variant="outline"
					size="sm"
					onClick={() => onUse(p)}
				>
					Dùng giá này
				</Button>
			)}
		</div>
	);
}
