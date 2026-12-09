import { describe, expect, it } from "vitest";
import type { LotDetail, Package, ScanResult } from "#/api/lot-api";
import type { StockBin } from "#/api/stock-types";
import {
	binFromScan,
	lotBinFromScan,
	lotProblem,
	prefillFromScan,
} from "./prefill";

const bin = (
	id: string,
	bin_type: StockBin["bin_type"] = "PRESERVATION",
	is_usable = true,
): StockBin => ({
	id,
	code: id.toUpperCase(),
	name: id,
	bin_type,
	zone: { id: "z1", code: "A", name: "Khu A", is_active: true },
	location: { id: "l1", code: "KHO1", name: "Kho 1", is_active: true },
	is_usable,
});

const lot = (balances: { bin: StockBin; qty_base: string }[]): LotDetail =>
	({
		id: "lot1",
		lot_code: "LOT2612-0001",
		item: {
			id: "item1",
			code: "NL01",
			name: "Nguyên liệu 1",
			item_type: "RAW_MATERIAL",
			base_uom_code: "KG",
			is_active: true,
		},
		status: "RELEASED",
		expiry_date: "2027-12",
		is_expired: false,
		qty_base: "100",
		balances: balances.map((b) => ({
			...b,
			value_vnd: "0",
			updated_at: "2026-12-09T00:00:00Z",
		})),
		qc_events: [],
	}) as unknown as LotDetail;

const pkg = {
	package_code: "LOT2612-0001-002",
	qty_base: "25",
	status: "ACTIVE",
} as Package;

describe("prefillFromScan", () => {
	it("nhãn thùng, lô ở một vị trí → điền lô + vị trí + SL thùng", () => {
		const result: ScanResult = {
			kind: "PACKAGE",
			code: pkg.package_code,
			package: pkg,
			lot: lot([{ bin: bin("b1"), qty_base: "100" }]),
		};
		const p = prefillFromScan(result);
		expect(p?.lot.id).toBe("lot1");
		expect(p?.lot.item.code).toBe("NL01");
		expect(p?.from?.bin.id).toBe("b1");
		expect(p?.qty).toBe("25");
		expect(p?.packageCode).toBe("LOT2612-0001-002");
	});

	it("nhãn lô: không điền SL; lô ở nhiều vị trí → không chọn sẵn", () => {
		const result: ScanResult = {
			kind: "LOT",
			code: "LOT2612-0001",
			lot: lot([
				{ bin: bin("b1"), qty_base: "60" },
				{ bin: bin("b2"), qty_base: "40" },
			]),
		};
		const p = prefillFromScan(result);
		expect(p?.qty).toBeUndefined();
		expect(p?.from).toBeNull();
		expect(p?.bins.map((b) => b.bin.id)).toEqual(["b1", "b2"]);
	});

	it("vị trí ưu tiên (vừa quét nhãn vị trí) được chọn nếu lô có tồn ở đó", () => {
		const result: ScanResult = {
			kind: "LOT",
			code: "LOT2612-0001",
			lot: lot([
				{ bin: bin("b1"), qty_base: "60" },
				{ bin: bin("b2"), qty_base: "40" },
			]),
		};
		expect(prefillFromScan(result, { preferBinId: "b2" })?.from?.bin.id).toBe(
			"b2",
		);
		expect(prefillFromScan(result, { preferBinId: "b9" })?.from).toBeNull();
	});

	it("lọc vị trí hết tồn, ngừng dùng, sai loại", () => {
		const result: ScanResult = {
			kind: "PACKAGE",
			code: pkg.package_code,
			package: pkg,
			lot: lot([
				{ bin: bin("b1"), qty_base: "0" },
				{ bin: bin("b2", "PRESERVATION", false), qty_base: "10" },
				{ bin: bin("b3", "TEMPORARY"), qty_base: "10" },
				{ bin: bin("b4"), qty_base: "10" },
			]),
		};
		const p = prefillFromScan(result, { allowedBinTypes: ["PRESERVATION"] });
		expect(p?.bins.map((b) => b.bin.id)).toEqual(["b4"]);
		expect(p?.from?.bin.id).toBe("b4");
	});

	it("nhãn vị trí / mã hàng → không phải lô", () => {
		const binResult: ScanResult = {
			kind: "BIN",
			code: "KHO1/A/B1",
			bin: bin("b1"),
		};
		expect(prefillFromScan(binResult)).toBeNull();
		expect(binFromScan(binResult)?.id).toBe("b1");
		expect(
			lotBinFromScan(binResult, [{ bin: bin("b1"), qty_base: "5" }])?.qty_base,
		).toBe("5");
		expect(lotBinFromScan(binResult, [{ bin: bin("b2") }])).toBeNull();
	});
});

describe("lotProblem", () => {
	const l = {
		lot_code: "LOT1",
		status: "QUARANTINE" as const,
		is_expired: true,
	};
	it("trạng thái QC không cho phép", () => {
		expect(lotProblem(l, { allowedStatuses: ["RELEASED"] })).toMatch(/Chờ QC/);
	});
	it("hết hạn khi phiếu chặn hàng hết hạn", () => {
		expect(
			lotProblem(l, { allowedStatuses: ["QUARANTINE"], rejectExpired: true }),
		).toMatch(/hết hạn/);
		expect(lotProblem(l, {})).toBeNull();
	});
});
