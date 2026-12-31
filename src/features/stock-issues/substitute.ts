import type { ItemUnit } from "#/api/item-api";
import type { OrderMaterial } from "#/api/production-order-api";
import type { StockIssueLine } from "#/api/stock-issue-api";
import { dec } from "#/lib/decimal";

export function filledQty(
	line: Pick<StockIssueLine, "qty" | "qty_base" | "planned_qty" | "substitute">,
) {
	if (!line.substitute) return line.qty_base;
	return dec.div(
		dec.mul(line.substitute.for_qty_base, line.qty),
		line.planned_qty,
	);
}

export function stillNeeded(
	material: Pick<OrderMaterial, "id" | "remaining_qty_base">,
	lines: readonly Pick<
		StockIssueLine,
		"material_id" | "qty" | "qty_base" | "planned_qty" | "substitute"
	>[],
) {
	const drafted = lines
		.filter((l) => l.material_id === material.id)
		.reduce((sum, l) => dec.add(sum, filledQty(l)), "0");
	return dec.positive(dec.sub(material.remaining_qty_base, drafted));
}

export function suggestedForQty({
	qty,
	uomId,
	units,
	sameBaseUnit,
	line,
}: {
	qty: string;
	uomId: string;
	units: readonly ItemUnit[];
	sameBaseUnit: boolean;
	line?: Pick<
		StockIssueLine,
		"uom_id" | "planned_qty" | "conversion_factor" | "substitute"
	>;
}) {
	const factor =
		units.find((u) => u.uom.id === uomId)?.factor_to_base ??
		(line?.uom_id === uomId ? line.conversion_factor : undefined);
	if (!factor || dec.sign(qty) <= 0) return "";
	const qtyBase = dec.mul(qty, factor);
	const share = line?.substitute
		? dec.div(
				dec.mul(line.substitute.for_qty_base, qtyBase),
				dec.mul(line.planned_qty, line.conversion_factor),
				3,
			)
		: sameBaseUnit
			? dec.round(qtyBase, 3)
			: "";
	return dec.sign(share) > 0 ? share : "";
}
