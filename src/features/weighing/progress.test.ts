import { describe, expect, it } from "vitest";
import type { ItemUnit } from "#/api/item-api";
import type { WeighingMaterial } from "#/api/production-order-api";
import {
	countDone,
	defaultUnit,
	firstNeeded,
	fromBase,
	groupPhases,
	needOf,
	smallInGrams,
	toBase,
	weighResult,
} from "./progress";

const material = (
	id: string,
	phase: string | null,
	required: string,
	taken: string,
	tracked = true,
) =>
	({
		id,
		phase_code: phase,
		required_qty_base: required,
		taken_qty_base: taken,
		is_stock_tracked: tracked,
	}) as WeighingMaterial;

const unit = (code: string, factor: string, source: ItemUnit["source"]) =>
	({
		uom: { id: code, code, name: code, is_active: true },
		factor_to_base: factor,
		source,
	}) as ItemUnit;

const units = [
	unit("KG", "1", "BASE"),
	unit("MG", "0.000001", "STANDARD"),
	unit("G", "0.001", "STANDARD"),
];

describe("tiến độ cân theo pha", () => {
	const materials = [
		material("a", "A", "10", "10"),
		material("b", "A", "5", "5.2"),
		material("nuoc", "A", "50", "0", false),
		material("c", "B", "1", "0.4"),
	];

	it("đếm nguyên liệu đủ, bỏ qua hàng không quản lý tồn", () => {
		expect(
			groupPhases(materials).map((p) => [p.code, p.done, p.total]),
		).toEqual([
			["A", 2, 2],
			["B", 0, 1],
		]);
		expect(countDone(materials)).toEqual({ done: 2, total: 3 });
	});

	it("còn cần không âm, chọn dòng còn thiếu trước", () => {
		expect(needOf(materials[1] as WeighingMaterial)).toBe("0");
		expect(needOf(materials[3] as WeighingMaterial)).toBe("0.6");
		expect(firstNeeded(materials.slice(0, 2))?.id).toBe("a");
		expect(
			firstNeeded([materials[0], materials[3]] as WeighingMaterial[])?.id,
		).toBe("c");
	});
});

describe("đơn vị cân", () => {
	it("còn cần dưới 1 kg thì mặc định gam", () => {
		expect(defaultUnit("0.25", units)?.uom.code).toBe("G");
		expect(defaultUnit("1", units)?.uom.code).toBe("KG");
		expect(defaultUnit("0", units)?.uom.code).toBe("KG");
		expect(defaultUnit("0.5", [unit("PCS", "1", "BASE")])?.uom.code).toBe(
			"PCS",
		);
	});

	it("đổi qua lại giữa đơn vị cân và đơn vị chính", () => {
		expect(toBase("250", "0.001")).toBe("0.25");
		expect(fromBase("0.25", "0.001")).toBe("250");
		expect(smallInGrams("0.05", "KG")).toBe("50");
		expect(smallInGrams("2", "KG")).toBeUndefined();
		expect(smallInGrams("0.5", "PCS")).toBeUndefined();
	});

	it("báo dư, thiếu, vừa đủ theo phần còn cần", () => {
		expect(weighResult("0.25", "250", "0.001")?.tone).toBe("exact");
		expect(weighResult("0.25", "260", "0.001")).toEqual({
			tone: "over",
			diffBase: "0.01",
		});
		expect(weighResult("0.25", "0.2", "1")).toEqual({
			tone: "under",
			diffBase: "0.05",
		});
		expect(weighResult("0.25", "", "1")).toBeUndefined();
	});
});
