import type { PlanMaterial } from "#/api/production-plan-api";
import { dec } from "#/lib/decimal";

export function unitCode(m: Pick<PlanMaterial, "unit" | "item">) {
	return m.unit?.code ?? m.item.base_uom_code;
}

export function toUnit(m: Pick<PlanMaterial, "unit">, qtyBase: string) {
	const per = m.unit?.base_per_unit;
	if (!per || dec.isZero(per)) return dec.str(qtyBase);
	return dec.div(qtyBase, per, 6);
}

export function toBase(m: Pick<PlanMaterial, "unit">, qty: string) {
	const per = m.unit?.base_per_unit;
	if (!per || dec.isZero(per)) return dec.str(qty);
	return dec.round(dec.mul(qty, per), 6);
}

export function pricePerUnit(
	m: Pick<PlanMaterial, "unit" | "last_purchase">,
	withVat: boolean,
) {
	const last = m.last_purchase;
	if (!last) return null;
	const base = withVat ? last.price_base_vnd_with_vat : last.price_base_vnd;
	return dec.mul(base, m.unit?.base_per_unit ?? "1");
}

export function amountFor(
	m: Pick<PlanMaterial, "last_purchase">,
	qtyBase: string,
	withVat: boolean,
) {
	const last = m.last_purchase;
	if (!last) return null;
	const base = withVat ? last.price_base_vnd_with_vat : last.price_base_vnd;
	return dec.round(dec.mul(qtyBase, base), 0);
}

export type PurchaseDraft = {
	selected: boolean;
	vendorId: string;
	qty: string;
};

export function initialDraft(m: PlanMaterial): PurchaseDraft {
	const vendorId = m.suggested_vendor?.id ?? m.vendors[0]?.id ?? "";
	const qty = toUnit(m, m.remaining);
	return {
		selected: dec.gt(m.remaining, 0) && vendorId !== "",
		vendorId,
		qty: dec.isZero(qty) ? "" : qty,
	};
}
