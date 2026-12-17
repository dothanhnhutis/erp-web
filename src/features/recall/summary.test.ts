import { describe, expect, it } from "vitest";
import type { RecallCustomer } from "#/api/lot-api";
import {
	recallKey,
	recallTotals,
	recipientCount,
	recipientName,
	stillHolding,
} from "./summary";

const row = (over: Partial<RecallCustomer>) =>
	({
		customer: { id: "c1", code: "KH01", name: "Hoa Sen", is_active: true },
		name: "Hoa Sen",
		item: { id: "i1", code: "KEM", name: "Kem", base_uom_code: "HOP" },
		issued_qty_base: "100",
		returned_qty_base: "0",
		outstanding_qty_base: "100",
		...over,
	}) as RecallCustomer;

const ampoule = {
	id: "i2",
	code: "AMP",
	name: "Ampoule",
	base_uom_code: "CHAI",
} as RecallCustomer["item"];

describe("recall", () => {
	const rows = [
		row({ returned_qty_base: "0.5", outstanding_qty_base: "99.5" }),
		row({
			customer: null,
			name: "Tạp hoá Cũ",
			issued_qty_base: "0.2",
			outstanding_qty_base: "0.2",
		}),
		row({ item: ampoule, outstanding_qty_base: "0" }),
		row({ customer: null, name: null, item: ampoule }),
	];

	it("cộng theo từng hàng, không trộn đơn vị", () => {
		expect(
			recallTotals(rows).map((t) => [
				t.item.code,
				t.issued,
				t.returned,
				t.outstanding,
			]),
		).toEqual([
			["AMP", "200", "0", "100"],
			["KEM", "100.2", "0.5", "99.7"],
		]);
	});

	it("đếm mỗi bên nhận một lần", () => {
		expect(recipientCount(rows)).toBe(3);
	});

	it("lọc khách còn giữ hàng và đặt tên khi phiếu cũ để trống", () => {
		expect(rows.map(stillHolding)).toEqual([true, true, false, true]);
		expect(recipientName(rows[3])).toBe("Không ghi bên nhận");
	});

	it("khoá dòng không trùng giữa các hàng và các bên nhận", () => {
		expect(new Set(rows.map(recallKey)).size).toBe(rows.length);
	});
});
