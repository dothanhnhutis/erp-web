import { describe, expect, it } from "vitest";
import type {
	CreditableLine,
	InvoiceableLine,
} from "#/api/customer-invoice-api";
import {
	fromCreditable,
	fromInvoiceable,
	groupPickLines,
	groupState,
	pickSelection,
	selectedCurrencies,
	toggleGroup,
	toggleLine,
} from "./pick-lines";

const item = {
	id: "it",
	code: "TP01",
	name: "Thành phẩm",
	item_type: "FINISHED_GOOD" as const,
	base_uom_code: "CAI",
	is_active: true,
};

const issued = (
	id: string,
	issueId: string,
	lineNo: number,
	over: Partial<InvoiceableLine> = {},
): InvoiceableLine => ({
	issue_line_id: id,
	issue_id: issueId,
	issue_number: `IS-${issueId}`,
	issued_at: `2026-12-0${issueId === "a" ? 2 : 1}T08:00:00Z`,
	customer: { id: "c", code: "KH01", name: "Khách", is_active: true },
	so_id: "so",
	so_number: `SO-${issueId}`,
	line_no: lineNo,
	item,
	lot_code: null,
	uom_code: "HOP",
	issued_qty: "10",
	invoiced_qty: "4",
	remaining_qty: "6",
	unit_price: "1000.5",
	vat_rate_pct: "8",
	currency: "VND",
	...over,
});

const lines = [
	issued("a2", "a", 2),
	issued("a1", "a", 1),
	issued("b1", "b", 1, {
		so_id: null,
		so_number: null,
		unit_price: null,
		vat_rate_pct: "0",
	}),
	issued("b2", "b", 2, { currency: "USD", unit_price: "2" }),
].map(fromInvoiceable);

describe("chọn dòng hàng để lập hoá đơn", () => {
	it("gom theo phiếu, sắp theo ngày, cộng tiền dòng có giá", () => {
		const groups = groupPickLines(lines);
		expect(groups.map((g) => g.docNumber)).toEqual(["IS-b", "IS-a"]);
		const [b, a] = groups;
		expect(a.lines.map((l) => l.id)).toEqual(["a1", "a2"]);
		expect(a.amount).toBe("12006");
		expect(a.orderNumbers).toEqual(["SO-a"]);
		expect(b.unpriced).toBe(1);
		expect(b.amount).toBe("12");
		expect(b.currencies).toEqual(["VND", "USD"]);
	});

	it("bật tắt cả phiếu hoặc từng dòng", () => {
		const [b, a] = groupPickLines(lines);
		const picked = toggleGroup(a, ["b1"], true);
		expect(picked).toEqual(["b1", "a1", "a2"]);
		expect(groupState(a, picked)).toBe("all");
		expect(groupState(b, picked)).toBe("some");
		expect(groupState(b, [])).toBe("none");
		expect(toggleGroup(a, picked, false)).toEqual(["b1"]);
		expect(toggleLine(picked, "a1", false)).toEqual(["b1", "a2"]);
		expect(toggleLine(["a1"], "a1", true)).toEqual(["a1"]);
	});

	it("phiếu chọn đủ gửi theo phiếu, chọn một phần gửi từng dòng", () => {
		const groups = groupPickLines(lines);
		expect(pickSelection(groups, ["a1", "a2", "b1"], "issue_line_id")).toEqual({
			docIds: ["a"],
			lines: [{ issue_line_id: "b1", qty: "6", vat_rate_pct: "0" }],
		});
		expect(selectedCurrencies(groups, ["a1", "b2"])).toEqual(["USD", "VND"]);
		expect(selectedCurrencies(groups, [])).toEqual([]);
	});

	it("dòng khách trả gửi theo return_line_id với giá hoá đơn gốc", () => {
		const returned: CreditableLine = {
			return_line_id: "r1",
			return_id: "r",
			return_number: "CR-1",
			returned_at: "2026-12-05T08:00:00Z",
			line_no: 1,
			item,
			lot_code: "L1",
			uom_code: "HOP",
			returned_qty: "3",
			credited_qty: "1",
			remaining_qty: "2",
			unit_price: "1000",
			vat_rate_pct: "10",
		};
		const second = { ...returned, return_line_id: "r2", line_no: 2 };
		const groups = groupPickLines([returned, second].map(fromCreditable));
		expect(groups[0].currencies).toEqual([]);
		expect(pickSelection(groups, ["r2"], "return_line_id")).toEqual({
			docIds: [],
			lines: [
				{
					return_line_id: "r2",
					qty: "2",
					unit_price: "1000",
					vat_rate_pct: "10",
				},
			],
		});
		expect(
			pickSelection(groups, ["r1", "r2"], "return_line_id").docIds,
		).toEqual(["r"]);
	});
});
