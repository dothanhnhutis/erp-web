import { describe, expect, it } from "vitest";
import type { Lot } from "#/api/lot-api";
import {
	lotFlags,
	lotStatusView,
	needsTestResult,
	releaseWarning,
} from "./constants";

const lot = (patch: Partial<Lot> = {}) =>
	({
		status: "RELEASED",
		release_basis: "QC",
		missing_coa: false,
		test_status: null,
		open_expired_input: false,
		sale_blocked: false,
		is_expired: false,
		source: null,
		vendor_lot: null,
		production_order_id: null,
		item: { item_type: "RAW_MATERIAL" },
		...patch,
	}) as Lot;

const keys = (l: Lot) => lotFlags(l).map((f) => f.label);

describe("nhãn phụ của lô", () => {
	it("lô QC duyệt đủ giấy tờ thì không có nhãn", () => {
		expect(keys(lot())).toEqual([]);
	});

	it("kho tiếp nhận không bao giờ hiện như QC đã duyệt", () => {
		expect(lotStatusView(lot({ release_basis: "WAREHOUSE" })).label).toBe(
			"Kho tiếp nhận",
		);
		expect(lotStatusView(lot()).label).toBe("Đã duyệt");
		expect(
			lotStatusView(lot({ status: "RETEST", release_basis: "WAREHOUSE" }))
				.label,
		).toBe("Chờ kiểm nghiệm lại");
	});

	it("thiếu COA thì báo nợ", () => {
		expect(keys(lot({ missing_coa: true }))).toEqual(["Nợ COA"]);
	});

	it("mẻ dùng lô hết hạn: chưa bán được cho tới khi đạt kiểm nghiệm", () => {
		expect(
			keys(
				lot({
					test_status: "PENDING",
					open_expired_input: true,
					sale_blocked: true,
				}),
			),
		).toEqual(["Chờ kiểm nghiệm", "Chưa được bán"]);
		expect(
			keys(lot({ test_status: "PASS", open_expired_input: true })),
		).toEqual(["Đạt kiểm nghiệm", "Có dùng lô hết hạn"]);
		expect(
			keys(
				lot({
					status: "REJECTED",
					test_status: "FAIL",
					open_expired_input: true,
					sale_blocked: true,
				}),
			),
		).toEqual(["Không đạt kiểm nghiệm"]);
	});
});

describe("lô nào nhập được kết quả kiểm nghiệm", () => {
	it("lô sản xuất hoặc thành phẩm, chưa bị loại", () => {
		expect(needsTestResult(lot())).toBe(false);
		expect(needsTestResult(lot({ production_order_id: "p1" }))).toBe(true);
		expect(
			needsTestResult(
				lot({ item: { item_type: "FINISHED_GOOD" } as Lot["item"] }),
			),
		).toBe(true);
		expect(
			needsTestResult(lot({ production_order_id: "p1", status: "REJECTED" })),
		).toBe(false);
	});
});

describe("cảnh báo trước khi duyệt lô", () => {
	const noCoa = lot({
		vendor_lot: { has_coa: false } as Lot["vendor_lot"],
	});

	it("thiếu COA chỉ chặn ở chế độ GMP", () => {
		expect(releaseWarning(noCoa, true, "GMP")).toMatch(/chưa có COA/);
		expect(releaseWarning(noCoa, true, "BASIC")).toBeUndefined();
	});

	it("vẫn cần lô NCC ở cả hai chế độ", () => {
		expect(releaseWarning(lot(), true, "BASIC")).toMatch(/gắn lô NCC/);
		expect(releaseWarning(lot(), true, "GMP")).toMatch(/kèm COA/);
	});
});
