import { describe, expect, it } from "vitest";
import type { MaterialReceiptRow } from "#/api/material-receipt-report-api";
import { fixTarget, rowIssues, summarizeIssues } from "./issues";

const row = (patch: Partial<MaterialReceiptRow> = {}): MaterialReceiptRow => ({
	line_no: 1,
	receipt: { id: "gr-1", gr_number: "GR2611-0001" },
	received_on: "2026-11-03",
	name: "Allantoin USP",
	name_source: "COA",
	item: {
		id: "item-1",
		code: "NL-ALLANTOIN",
		name: "Allantoin",
		item_type: "RAW_MATERIAL",
		base_uom_code: "KG",
		is_active: true,
	} as MaterialReceiptRow["item"],
	lot: { id: "lot-1", lot_code: "LOT2611-0001" },
	vendor_lot_id: "vl-1",
	vendor_name: "Nguyễn Bá",
	manufacturer: "CISME Italy S.R.L.",
	uom_code: "KG",
	vendor_lot_code: "26LOT01261",
	expiry_date: "2031-03",
	qty: "25",
	qc_result: "PASSED",
	...patch,
});

describe("rowIssues", () => {
	it("dòng đủ thông tin thì không nhắc", () => {
		expect(rowIssues(row())).toEqual([]);
		expect(rowIssues(row({ qc_result: "FAILED" }))).toEqual([]);
	});

	it("nêu từng thứ còn thiếu", () => {
		expect(
			rowIssues(
				row({
					name_source: "VENDOR_ITEM",
					manufacturer: null,
					expiry_date: null,
					qc_result: null,
				}),
			),
		).toEqual(["COA_NAME", "MANUFACTURER", "EXPIRY", "QC"]);
	});

	it("chưa có lô NCC thì chỉ nhắc khai báo lô NCC", () => {
		expect(
			rowIssues(
				row({
					vendor_lot_id: null,
					vendor_lot_code: null,
					name_source: "ITEM",
					manufacturer: null,
					expiry_date: null,
				}),
			),
		).toEqual(["VENDOR_LOT"]);
	});
});

describe("summarizeIssues", () => {
	it("đếm số dòng và số lần thiếu theo loại", () => {
		expect(
			summarizeIssues([
				row(),
				row({ name_source: "ITEM", qc_result: null }),
				row({ qc_result: null }),
			]),
		).toEqual({
			rowCount: 2,
			items: [
				{ issue: "COA_NAME", count: 1 },
				{ issue: "QC", count: 2 },
			],
		});
	});
});

describe("fixTarget", () => {
	it("thiếu thông tin lô NCC thì mở lô NCC", () => {
		expect(fixTarget(row({ manufacturer: null }), true)).toEqual({
			kind: "vendor-lot",
			id: "vl-1",
		});
	});

	it("chưa có lô NCC hoặc chỉ thiếu QC thì mở lô trong kho", () => {
		expect(fixTarget(row({ vendor_lot_id: null }), true)).toEqual({
			kind: "lot",
			id: "lot-1",
		});
		expect(fixTarget(row({ qc_result: null }), true)).toEqual({
			kind: "lot",
			id: "lot-1",
		});
	});

	it("không xem được lô thì mở phiếu nhập", () => {
		expect(fixTarget(row({ manufacturer: null }), false)).toEqual({
			kind: "receipt",
			id: "gr-1",
		});
		expect(fixTarget(row({ vendor_lot_id: null, lot: null }), true)).toEqual({
			kind: "receipt",
			id: "gr-1",
		});
	});
});
