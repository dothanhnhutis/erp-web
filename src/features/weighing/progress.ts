import type { ItemUnit } from "#/api/item-api";
import type {
	WeighingLine,
	WeighingMaterial,
} from "#/api/production-order-api";
import { dec } from "#/lib/decimal";

const UNIT_SCALE = 6;

export type WeighingPhase = {
	code: string | null;
	materials: WeighingMaterial[];
	done: number;
	total: number;
};

export const needOf = (
	m: Pick<WeighingMaterial, "required_qty_base" | "taken_qty_base">,
) => dec.positive(dec.sub(m.required_qty_base, m.taken_qty_base));

export const isEnough = (
	m: Pick<WeighingMaterial, "required_qty_base" | "taken_qty_base">,
) => dec.isZero(needOf(m));

export function countDone(materials: readonly WeighingMaterial[]) {
	const tracked = materials.filter((m) => m.is_stock_tracked);
	return { done: tracked.filter(isEnough).length, total: tracked.length };
}

export function groupPhases(
	materials: readonly WeighingMaterial[],
): WeighingPhase[] {
	const groups = new Map<string | null, WeighingMaterial[]>();
	for (const m of materials)
		groups.set(m.phase_code, [...(groups.get(m.phase_code) ?? []), m]);
	return [...groups].map(([code, list]) => ({
		code,
		materials: list,
		...countDone(list),
	}));
}

export const weighedLinesOf = (
	lines: readonly WeighingLine[],
	materialId: string,
) => lines.filter((l) => l.material_id === materialId && l.weighed_by);

export const weighableFor = (
	materials: readonly WeighingMaterial[],
	itemId: string,
) => materials.filter((m) => m.is_stock_tracked && m.item.id === itemId);

export const firstNeeded = (materials: readonly WeighingMaterial[]) =>
	materials.find((m) => !isEnough(m)) ?? materials[0];

export function defaultUnit(needBase: string, units: readonly ItemUnit[]) {
	const base = units.find((u) => u.source === "BASE");
	if (!base || dec.sign(needBase) <= 0 || dec.gte(needBase, "1")) return base;
	return (
		units.find(
			(u) =>
				u.uom.is_active &&
				u.source === "STANDARD" &&
				dec.cmp(u.factor_to_base, "0.001") === 0,
		) ?? base
	);
}

export const toBase = (qty: string, factor: string) =>
	dec.mul(qty, factor, UNIT_SCALE);

export const fromBase = (qtyBase: string, factor: string) =>
	dec.div(qtyBase, factor, UNIT_SCALE);

export function weighResult(
	need: string,
	qty: string,
	factor: string,
): { tone: "over" | "under" | "exact"; diffBase: string } | undefined {
	if (dec.sign(qty) <= 0) return undefined;
	const diff = dec.sub(toBase(qty, factor), need);
	const sign = dec.sign(diff);
	return {
		tone: sign > 0 ? "over" : sign < 0 ? "under" : "exact",
		diffBase: dec.abs(diff),
	};
}

export const smallInGrams = (qtyBase: string, baseUomCode: string) =>
	baseUomCode === "KG" && dec.sign(qtyBase) > 0 && dec.lt(qtyBase, "1")
		? dec.mul(qtyBase, "1000")
		: undefined;
