import { describe, expect, it } from "vitest";
import {
	defaultReceivingBinType,
	receivingBinTypes,
	sameCheck,
} from "./constants";

describe("vị trí nhận hàng theo chế độ", () => {
	it("GMP: hàng cần QC chỉ vào tạm trữ", () => {
		expect(receivingBinTypes("GMP", true, true)).toEqual(["TEMPORARY"]);
		expect(receivingBinTypes("GMP", false, true)).toEqual([
			"PRESERVATION",
			"TEMPORARY",
		]);
	});

	it("Cơ bản: khớp thì cất thẳng vào lưu trữ được", () => {
		expect(receivingBinTypes("BASIC", true, true)).toEqual([
			"PRESERVATION",
			"TEMPORARY",
		]);
	});

	it("không khớp thì luôn vào tạm trữ", () => {
		for (const mode of ["BASIC", "GMP", undefined] as const)
			expect(receivingBinTypes(mode, false, false)).toEqual(["TEMPORARY"]);
	});

	it("chưa biết chế độ hoặc hàng thì chưa giới hạn", () => {
		expect(receivingBinTypes(undefined, true, true)).toBeUndefined();
		expect(receivingBinTypes("BASIC", undefined, true)).toBeUndefined();
	});

	it("vị trí mặc định khi lấy dòng từ PO", () => {
		expect(defaultReceivingBinType("BASIC")).toBe("PRESERVATION");
		expect(defaultReceivingBinType("GMP")).toBe("TEMPORARY");
		expect(defaultReceivingBinType(undefined)).toBe("TEMPORARY");
	});
});

describe("so sánh đối chiếu", () => {
	it("ghi chú trống và null là như nhau", () => {
		expect(
			sameCheck(
				{ method: "LABEL", matched: true, notes: null },
				{ method: "LABEL", matched: true, notes: "" },
			),
		).toBe(true);
		expect(
			sameCheck(
				{ method: "LABEL", matched: true, notes: null },
				{ method: "COA_PAPER", matched: true, notes: null },
			),
		).toBe(false);
	});
});
