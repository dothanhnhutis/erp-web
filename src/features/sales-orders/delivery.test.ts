import { describe, expect, it } from "vitest";
import type { SalesOrderLine } from "#/api/sales-order-api";
import type { PickedLot, PickSuggestion } from "#/api/stock-api";
import {
	deliveryRequests,
	deliveryRows,
	deliveryUnit,
	draftIssues,
	hasRemaining,
	issueLinesFromPicks,
	remainingToDeliver,
	shortLines,
} from "./delivery";

const line = (over: Partial<SalesOrderLine> = {}): SalesOrderLine => ({
	id: "l1",
	line_no: 1,
	item: {
		id: "i1",
		code: "KEM-50",
		name: "Kem dưỡng 50 g",
		item_type: "FINISHED_GOOD",
		base_uom_code: "HOP",
		is_active: true,
	},
	uom_id: "thung",
	uom_code: "THUNG",
	uom_name: "Thùng",
	conversion_factor: "24",
	ordered_qty: "10",
	ordered_qty_base: "240",
	unit_price: "100000",
	vat_rate_pct: "8",
	line_amount: "1000000",
	line_vat_amount: "80000",
	line_amount_with_vat: "1080000",
	delivered_qty_base: "120",
	returned_qty_base: "0",
	remaining_qty_base: "120",
	notes: null,
	...over,
});

const pick = (over: Partial<PickedLot>): PickedLot =>
	({
		lot: { id: "lotA" },
		bin: { id: "bin1" },
		uom_id: "thung",
		uom_code: "THUNG",
		qty: "5",
		qty_base: "120",
		available_qty_base: "500",
		...over,
	}) as PickedLot;

const suggestion = (over: Partial<PickSuggestion>): PickSuggestion => ({
	line: 1,
	requested_qty_base: "120",
	picks: [],
	short_qty_base: "0",
	...over,
});

describe("remainingToDeliver", () => {
	it("trừ phần đã nằm trong phiếu đang lập, không âm", () => {
		const issued = [
			{ sales_order_line_id: "l1", qty_base: "100" },
			{ sales_order_line_id: "khac", qty_base: "50" },
			{ sales_order_line_id: null, qty_base: "50" },
		];
		expect(remainingToDeliver(line())).toBe("120");
		expect(remainingToDeliver(line(), issued)).toBe("20");
		expect(remainingToDeliver(line(), [...issued, ...issued])).toBe("0");
	});
});

describe("deliveryUnit", () => {
	it("chia hết thì giữ đơn vị của đơn", () => {
		expect(deliveryUnit(line(), "120")).toEqual({
			uom_id: "thung",
			uom_code: "THUNG",
			factor: "24",
			qty: "5",
		});
	});

	it("lẻ không biểu diễn được thì dùng đơn vị chính", () => {
		expect(deliveryUnit(line(), "10")).toEqual({
			uom_id: undefined,
			uom_code: "HOP",
			factor: "1",
			qty: "10",
		});
	});

	it("làm tròn xuống, không vượt số còn lại", () => {
		expect(deliveryUnit(line({ conversion_factor: "3" }), "0.123456").qty).toBe(
			"0.123",
		);
	});
});

describe("deliveryRows", () => {
	it("chỉ lấy dòng còn thiếu, mặc định chọn hết số còn lại", () => {
		const rows = deliveryRows([
			line(),
			line({ id: "l2", remaining_qty_base: "0" }),
		]);
		expect(rows.map((r) => [r.line.id, r.checked, r.qty])).toEqual([
			["l1", true, "5"],
		]);
		expect(rows[0].problem).toBeUndefined();
	});

	it("giữ phần người dùng sửa và báo khi vượt", () => {
		const [over] = deliveryRows([line()], { l1: { qty: "5.5" } });
		expect(over.problem).toMatch(/Vượt số còn phải giao \(120 HOP\)/);
		const [empty] = deliveryRows([line()], { l1: { qty: "" } });
		expect(empty.problem).toMatch(/lớn hơn 0/);
		const [off] = deliveryRows([line()], { l1: { qty: "", checked: false } });
		expect(off.problem).toBeUndefined();
	});

	it("đổi thành dòng phiếu xuất gắn dòng đơn", () => {
		const rows = deliveryRows([line(), line({ id: "l2" })], {
			l1: { qty: "2,5" },
			l2: { checked: false },
		});
		expect(deliveryRequests(rows).map((r) => r.input)).toEqual([
			{
				item_id: "i1",
				uom_id: "thung",
				qty: "2.5",
				sales_order_line_id: "l1",
			},
		]);
	});
});

describe("issueLinesFromPicks", () => {
	const requests = deliveryRequests(deliveryRows([line()]));

	it("tách theo lô, phần lẻ chuyển về đơn vị chính", () => {
		const { lines, problems } = issueLinesFromPicks(requests, [
			suggestion({
				picks: [
					pick({ qty: "0.416667", qty_base: "10" }),
					pick({
						lot: { id: "lotB" } as PickedLot["lot"],
						qty: "4.5",
						qty_base: "108",
					}),
				],
				short_qty_base: "2",
			}),
		]);
		expect(lines).toEqual([
			{
				item_id: "i1",
				lot_id: "lotA",
				storage_bin_id: "bin1",
				uom_id: undefined,
				qty: "10",
				sales_order_line_id: "l1",
			},
			{
				item_id: "i1",
				lot_id: "lotB",
				storage_bin_id: "bin1",
				uom_id: "thung",
				qty: "4.5",
				sales_order_line_id: "l1",
			},
		]);
		expect(problems).toEqual(["KEM-50: thiếu 2 HOP"]);
	});

	it("gợi ý lỗi thì nêu lý do, không sinh dòng", () => {
		expect(
			issueLinesFromPicks(requests, [
				suggestion({ error: "hàng đã tắt" }),
				suggestion({ line: 9 }),
			]),
		).toEqual({ lines: [], problems: ["KEM-50: hàng đã tắt"] });
	});
});

describe("shortLines", () => {
	it("chỉ các dòng thiếu", () => {
		const lines = [line(), line({ id: "l2" }), line({ id: "l3" })];
		const result = shortLines(lines, [
			{
				line_id: "l1",
				remaining_qty_base: "120",
				available_qty_base: "100",
				short_qty_base: "20",
			},
			{
				line_id: "l2",
				remaining_qty_base: "120",
				available_qty_base: "200",
				short_qty_base: "0.000",
			},
		]);
		expect(result.map((s) => [s.line.id, s.short_qty_base])).toEqual([
			["l1", "20"],
		]);
		expect(shortLines(lines, undefined)).toEqual([]);
	});
});

describe("trạng thái giao của đơn", () => {
	it("phiếu nháp và phần còn lại", () => {
		const issue = {
			id: "x",
			issue_number: "X",
			issued_at: "",
			posted_at: null,
		};
		expect(
			draftIssues({
				issues: [
					{ ...issue, status: "DRAFT" },
					{ ...issue, status: "POSTED" },
				],
			}),
		).toHaveLength(1);
		expect(hasRemaining({ lines: [line({ remaining_qty_base: "0" })] })).toBe(
			false,
		);
		expect(hasRemaining({ lines: [line()] })).toBe(true);
	});
});
