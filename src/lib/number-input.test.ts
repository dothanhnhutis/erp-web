import { describe, expect, it } from "vitest";
import {
	caretAfterSignificant,
	formatDecimalInput,
	normalizePastedNumber,
	parseDecimalInput,
	significantBefore,
} from "./number-input";

describe("formatDecimalInput", () => {
	it("nhóm hàng nghìn bằng dấu chấm, thập phân bằng dấu phẩy", () => {
		expect(formatDecimalInput("")).toBe("");
		expect(formatDecimalInput(null)).toBe("");
		expect(formatDecimalInput("999")).toBe("999");
		expect(formatDecimalInput("1000")).toBe("1.000");
		expect(formatDecimalInput("1250000.5")).toBe("1.250.000,5");
		expect(formatDecimalInput("1250000.5000")).toBe("1.250.000,5000");
		expect(formatDecimalInput("12.")).toBe("12,");
		expect(formatDecimalInput("0.25")).toBe("0,25");
		// Giá trị cũ còn dấu phẩy
		expect(formatDecimalInput("1234,5")).toBe("1.234,5");
	});
});

describe("parseDecimalInput", () => {
	it("bỏ dấu chấm nhóm, phẩy đầu tiên là thập phân", () => {
		expect(parseDecimalInput("")).toBe("");
		expect(parseDecimalInput("1.000")).toBe("1000");
		expect(parseDecimalInput("1.250.000,5")).toBe("1250000.5");
		expect(parseDecimalInput("12,")).toBe("12.");
		expect(parseDecimalInput("1,2,3")).toBe("1.23");
		expect(parseDecimalInput("1a2b")).toBe("12");
	});

	it("định dạng rồi đọc lại giữ nguyên giá trị", () => {
		for (const v of ["0", "1000", "1250000.5", "0.001", "123456789012.1234"]) {
			expect(parseDecimalInput(formatDecimalInput(v))).toBe(v);
		}
	});
});

describe("normalizePastedNumber", () => {
	it("hiểu số chép từ app và số dạng máy", () => {
		expect(normalizePastedNumber("1.250.000,5")).toBe("1250000,5");
		expect(normalizePastedNumber("1.000")).toBe("1000");
		expect(normalizePastedNumber("12.500.000")).toBe("12500000");
		expect(normalizePastedNumber("1250000.5")).toBe("1250000,5");
		expect(normalizePastedNumber("1.5")).toBe("1,5");
		expect(normalizePastedNumber(" 2 500 ")).toBe("2500");
	});
});

describe("vị trí con trỏ", () => {
	it("giữ con trỏ sau cùng chữ số khi chèn dấu chấm nhóm", () => {
		// Gõ "1000" → hiển thị "1.000": con trỏ cuối vẫn ở cuối
		expect(significantBefore("1000", 4)).toBe(4);
		expect(caretAfterSignificant("1.000", 4)).toBe(5);
		// Con trỏ sau chữ số thứ 2 của "1.000" (giữa "1.0|00")
		expect(significantBefore("1.000", 3)).toBe(2);
		expect(caretAfterSignificant("1.000", 2)).toBe(3);
		expect(caretAfterSignificant("1.000", 0)).toBe(0);
	});
});
