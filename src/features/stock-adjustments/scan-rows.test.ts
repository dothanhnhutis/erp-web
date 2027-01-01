import { describe, expect, it } from "vitest";
import type { ScanPrefill } from "#/features/scan/prefill";
import { notInScanBin, type ScanBin } from "#/features/scan/rows/rows";
import {
	type AdjustmentScanRow,
	addAdjustmentScan,
	adjustmentRowInput,
	adjustmentRowMissing,
	placeInScanBin,
} from "./scan-rows";

const place = (id: string) => ({
	id,
	code: id,
	zone: { code: "Z" },
	location: { code: "K" },
});

const scanBin = (id: string) =>
	({ bin: place(id), code: `K/Z/${id}` }) as ScanBin;

const box = (code: string, from: string | null = "b1") =>
	({
		lot: {
			id: "l1",
			lot_code: "L1",
			item: { id: "a", code: "A", name: "Hàng A", base_uom_code: "kg" },
		},
		bins: [{ bin: place("b1"), qty_base: "50" }],
		from: from && { bin: place(from), qty_base: "50" },
		packageCode: code,
		qty: "25",
	}) as unknown as ScanPrefill;

const rowOf = (scan: ScanPrefill, change: Partial<AdjustmentScanRow> = {}) =>
	({
		...addAdjustmentScan([], scan, () => "r1").rows[0],
		...change,
	}) as AdjustmentScanRow;

describe("quét phiếu điều chỉnh", () => {
	it("gộp thùng nhưng không tự điền số lượng", () => {
		const one = addAdjustmentScan([], box("T1"), () => "r1").rows;
		const two = addAdjustmentScan(one, box("T2"), () => "r2").rows;
		expect(two).toHaveLength(1);
		expect(two[0]).toMatchObject({ qty: "", packages: [{}, {}] });
		expect(adjustmentRowMissing(rowOf(box("T1")), ["decrease"])).toBe(
			"Chờ nhập lượng giảm",
		);
	});

	it("ghi số âm khi giảm, số dương khi tăng", () => {
		const row = rowOf(box("T1"), { qty: "1.25" });
		expect(adjustmentRowInput(row, ["decrease"]).qty_delta_base).toBe("-1.25");
		expect(adjustmentRowInput(row, ["increase"]).qty_delta_base).toBe("1.25");
	});

	it("lý do khác phải chọn tăng hay giảm", () => {
		const both = ["increase", "decrease"] as const;
		const row = rowOf(box("T1"), { qty: "60" });
		expect(adjustmentRowMissing(row, both)).toBe("Chờ nhập tăng hay giảm");
		expect(adjustmentRowMissing({ ...row, direction: "decrease" }, both)).toBe(
			"Vượt tồn hiện có (50)",
		);
		expect(
			adjustmentRowMissing({ ...row, direction: "increase" }, both),
		).toBeUndefined();
	});

	it("hàng tìm thấy ghi được vào vị trí chưa có lô, hàng giảm thì không", () => {
		const found = placeInScanBin(box("T1"), scanBin("b9"), ["increase"]);
		expect(found.from).toEqual({ bin: place("b9") });
		expect(notInScanBin(found, scanBin("b9"))).toBeUndefined();
		const lost = placeInScanBin(box("T1"), scanBin("b9"), ["decrease"]);
		expect(notInScanBin(lost, scanBin("b9"))).toMatchObject({
			tone: "error",
			text: expect.stringContaining("K/Z/b1"),
		});
		expect(
			adjustmentRowMissing(rowOf(found, { qty: "1", direction: "decrease" }), [
				"increase",
				"decrease",
			]),
		).toBe("Chờ nhập vị trí đang có hàng");
	});
});
