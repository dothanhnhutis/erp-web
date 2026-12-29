import { describe, expect, it } from "vitest";
import type { ItemUnit } from "#/api/item-api";
import type { LineSubstitute } from "#/api/stock-issue-api";
import { filledQty, suggestedForQty } from "./substitute";

const units = [
	{ uom: { id: "kg" }, factor_to_base: "1", source: "BASE" },
	{ uom: { id: "g" }, factor_to_base: "0.001", source: "STANDARD" },
] as ItemUnit[];
const substitute = { for_qty_base: "50" } as LineSubstitute;

describe("filledQty", () => {
	it("dòng thường tính đúng lượng xuất", () => {
		expect(
			filledQty({
				qty: "5",
				qty_base: "5",
				planned_qty: "5",
				substitute: null,
			}),
		).toBe("5");
	});

	it("dòng thay thế tính theo lượng được thay, chỉnh theo số cân", () => {
		expect(
			filledQty({ qty: "54", qty_base: "54", planned_qty: "60", substitute }),
		).toBe("45");
	});
});

describe("suggestedForQty", () => {
	const base = { units, sameBaseUnit: true };

	it("dòng mới lấy bằng lượng xuất quy về đơn vị chính", () => {
		expect(suggestedForQty({ ...base, qty: "1.2", uomId: "kg" })).toBe("1.2");
		expect(suggestedForQty({ ...base, qty: "500", uomId: "g" })).toBe("0.5");
	});

	it("khác đơn vị chính, chưa nhập lượng hoặc chưa biết đơn vị thì để người dùng nhập", () => {
		expect(
			suggestedForQty({ ...base, sameBaseUnit: false, qty: "1", uomId: "kg" }),
		).toBe("");
		expect(suggestedForQty({ ...base, qty: "", uomId: "kg" })).toBe("");
		expect(suggestedForQty({ ...base, qty: "1", uomId: "l" })).toBe("");
		expect(suggestedForQty({ ...base, qty: "0.1", uomId: "g" })).toBe("");
	});

	it("sửa dòng thì giữ tỉ lệ thay đã nhập", () => {
		const line = {
			uom_id: "kg",
			planned_qty: "60",
			conversion_factor: "1",
			substitute,
		};
		expect(suggestedForQty({ ...base, line, qty: "30", uomId: "kg" })).toBe(
			"25",
		);
		expect(suggestedForQty({ ...base, line, qty: "30000", uomId: "g" })).toBe(
			"25",
		);
		expect(
			suggestedForQty({ ...base, units: [], line, qty: "60", uomId: "kg" }),
		).toBe("50");
	});
});
