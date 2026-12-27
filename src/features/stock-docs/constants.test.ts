import { describe, expect, it } from "vitest";
import {
	binTypesForLotStatus,
	issueLotRules,
	issueLotStatuses,
	lotCodeError,
} from "./constants";

describe("lotCodeError", () => {
	it("trống = để hệ thống cấp", () => {
		expect(lotCodeError("  ")).toBeUndefined();
	});

	it("chặn dạng mã hệ thống", () => {
		expect(lotCodeError("LOT2612-0001")).toMatch(/hệ thống cấp/);
		expect(lotCodeError("lot2612-12")).toMatch(/hệ thống cấp/);
	});

	it("ký tự cho phép", () => {
		expect(lotCodeError("eth-01/a.b_c")).toBeUndefined();
		expect(lotCodeError("-ABC")).toBeDefined();
		expect(lotCodeError("Lô 1")).toBeDefined();
		expect(lotCodeError("A".repeat(51))).toBeDefined();
	});
});

describe("trạng thái lô được xuất theo loại phiếu", () => {
	it("khớp IssueType::allows_status của BE", () => {
		expect(issueLotStatuses.PRODUCTION).toEqual(["RELEASED"]);
		expect(issueLotStatuses.SALE).toEqual(["RELEASED"]);
		expect([...issueLotStatuses.QC_SAMPLE].sort()).toEqual([
			"QUARANTINE",
			"RELEASED",
			"RETEST",
		]);
		for (const type of ["RETURN_VENDOR", "SCRAP"] as const)
			expect([...issueLotStatuses[type]].sort()).toEqual([
				"QUARANTINE",
				"REJECTED",
				"RELEASED",
				"RETEST",
			]);
	});
});

describe("lô chọn được theo chế độ vận hành", () => {
	it("Cơ bản: sản xuất chọn được lô hết hạn / chờ đánh giá lại", () => {
		expect(issueLotRules("PRODUCTION", "BASIC")).toEqual({
			allowedStatuses: ["RELEASED", "RETEST"],
			rejectExpired: false,
			rejectSaleBlocked: false,
		});
	});

	it("GMP hoặc chưa biết chế độ: giữ luật chặt", () => {
		for (const mode of ["GMP", undefined] as const)
			expect(issueLotRules("PRODUCTION", mode)).toEqual({
				allowedStatuses: ["RELEASED"],
				rejectExpired: true,
				rejectSaleBlocked: false,
			});
	});

	it("bán hàng luôn chặn lô hết hạn và lô chưa được bán", () => {
		for (const mode of ["BASIC", "GMP"] as const)
			expect(issueLotRules("SALE", mode)).toEqual({
				allowedStatuses: ["RELEASED"],
				rejectExpired: true,
				rejectSaleBlocked: true,
			});
	});
});

describe("luật vị trí theo trạng thái lô", () => {
	it("khớp BE", () => {
		expect(binTypesForLotStatus.QUARANTINE).toEqual(["TEMPORARY"]);
		expect(binTypesForLotStatus.RELEASED).toEqual([
			"PRESERVATION",
			"TEMPORARY",
		]);
		expect(binTypesForLotStatus.REJECTED).toEqual(["RETURNS", "DISPOSAL"]);
	});
});
