import { describe, expect, it } from "vitest";
import type { ReturnableLine } from "#/api/customer-return-api";
import {
	fullReturnQty,
	pickReturnBin,
	remainingToReturn,
	returnLineInputs,
	returnQtyProblem,
	returnRows,
} from "./return-lines";

const line = (over: Partial<ReturnableLine> = {}) =>
	({
		issue_line_id: "l1",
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
		qty: "10",
		qty_base: "240",
		returned_qty_base: "48",
		returnable_qty_base: "192",
		...over,
	}) as ReturnableLine;

const bin = { id: "b1" };

describe("remainingToReturn", () => {
	const inReturn = [
		{ id: "r1", issue_line_id: "l1", qty_base: "24" },
		{ id: "r2", issue_line_id: "l1", qty_base: "48" },
		{ id: "r3", issue_line_id: "l2", qty_base: "100" },
	];

	it("trừ các dòng khác của chính phiếu trả", () => {
		expect(remainingToReturn(line(), inReturn)).toBe("120");
		expect(remainingToReturn(line(), inReturn, "r2")).toBe("168");
	});

	it("không bao giờ âm", () => {
		expect(
			remainingToReturn(line({ returnable_qty_base: "24" }), inReturn),
		).toBe("0");
	});
});

describe("fullReturnQty", () => {
	it("chỉ gợi ý trả hết khi chia hết cho đơn vị của phiếu xuất", () => {
		expect(fullReturnQty(line(), "192")).toBe("8");
		expect(fullReturnQty(line({ conversion_factor: "7" }), "10")).toBe(
			undefined,
		);
	});
});

describe("returnQtyProblem", () => {
	it("chặn số sai và số vượt hàng khách còn giữ", () => {
		expect(returnQtyProblem("8", "24", "192", "HOP")).toBeUndefined();
		expect(returnQtyProblem("8.001", "24", "192", "HOP")).toContain("192 HOP");
		for (const bad of ["0", "-1", "abc", "1.2345"])
			expect(returnQtyProblem(bad, "24", "192", "HOP")).toContain(
				"Nhập số lớn hơn 0",
			);
	});
});

describe("returnRows", () => {
	it("bỏ dòng khách đã trả hết và chỉ bắt lỗi dòng có nhập số", () => {
		const lines = [
			line(),
			line({ issue_line_id: "l2", returnable_qty_base: "0" }),
			line({ issue_line_id: "l3" }),
		];
		const rows = returnRows(lines, { l1: { qty: "2" } });
		expect(rows.map((r) => r.line.issue_line_id)).toEqual(["l1", "l3"]);
		expect(rows[0].binProblem).toBe("Chọn vị trí hàng trả");
		expect(rows[1].binProblem).toBeUndefined();
	});

	it("chỉ gửi các dòng có số lượng", () => {
		const rows = returnRows([line(), line({ issue_line_id: "l3" })], {
			l1: { qty: "2,5", bin },
			l3: { bin },
		});
		expect(returnLineInputs(rows)).toEqual([
			{
				issue_line_id: "l1",
				storage_bin_id: "b1",
				uom_id: "thung",
				qty: "2.5",
			},
		]);
	});
});

describe("pickReturnBin", () => {
	const raw = line({
		issue_line_id: "l3",
		item: { ...line().item, item_type: "RAW_MATERIAL" },
	});

	it("điền vị trí cho dòng cùng loại hàng còn trống", () => {
		const other = { id: "b2" };
		const next = pickReturnBin(
			[line(), line({ issue_line_id: "l2" }), raw],
			{ l2: { qty: "1" } },
			"l1",
			bin,
		);
		expect(next).toEqual({ l1: { bin }, l2: { qty: "1", bin } });
		expect(
			pickReturnBin(
				[line(), line({ issue_line_id: "l2" })],
				{ l2: { bin: other } },
				"l1",
				bin,
			).l2.bin,
		).toBe(other);
	});

	it("bỏ chọn thì chỉ đổi dòng đó", () => {
		expect(
			pickReturnBin([line()], { l1: { bin }, l2: { bin } }, "l1", null),
		).toEqual({ l1: { bin: null }, l2: { bin } });
	});
});
