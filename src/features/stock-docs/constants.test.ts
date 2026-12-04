import { describe, expect, it } from "vitest";
import { binTypesForLotStatus, lotCodeError } from "./constants";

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
