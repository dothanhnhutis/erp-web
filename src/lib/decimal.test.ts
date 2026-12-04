import { describe, expect, it } from "vitest";
import { dec } from "./decimal";

describe("dec", () => {
	it("chuẩn hoá chuỗi", () => {
		expect(dec.str("001.500")).toBe("1.5");
		expect(dec.str("-0.000")).toBe("0");
		expect(dec.str(" 1,25 ")).toBe("1.25");
		expect(dec.str("")).toBe("0");
		expect(dec.str("abc")).toBe("0");
		expect(dec.str(null)).toBe("0");
		expect(dec.str(".5")).toBe("0.5");
	});

	it("cộng / trừ không mất chính xác", () => {
		expect(dec.add("0.1", "0.2")).toBe("0.3");
		expect(dec.sub("1", "0.9")).toBe("0.1");
		// 18 chữ số có nghĩa: Number làm tròn sai
		expect(dec.add("123456789012.123456", "0.000001")).toBe(
			"123456789012.123457",
		);
		expect(dec.sub("10", "12.5")).toBe("-2.5");
		expect(dec.sum(["1.1", "2.2", "3.3"])).toBe("6.6");
		expect(dec.sum([])).toBe("0");
	});

	it("nhân, làm tròn nửa lên khi có scale", () => {
		expect(dec.mul("1.5", "2")).toBe("3");
		expect(dec.mul("0.333", "3")).toBe("0.999");
		expect(dec.mul("2.675", "1", 2)).toBe("2.68");
		expect(dec.mul("-2.675", "1", 2)).toBe("-2.68");
		expect(dec.mul("1250000.123456", "40", 2)).toBe("50000004.94");
	});

	it("chia với scale", () => {
		expect(dec.div("1", "3", 4)).toBe("0.3333");
		expect(dec.div("2", "3", 4)).toBe("0.6667");
		expect(dec.div("2", "100", 4)).toBe("0.02");
		expect(dec.div("-1", "8", 2)).toBe("-0.13");
		expect(dec.div("5", "0")).toBe("0");
	});

	it("cắt bớt / làm tròn", () => {
		expect(dec.trunc("1.23456", 3)).toBe("1.234");
		expect(dec.trunc("-1.23456", 3)).toBe("-1.234");
		expect(dec.trunc("1.2", 3)).toBe("1.2");
		expect(dec.round("1.2345", 3)).toBe("1.235");
		expect(dec.round("1.2344", 3)).toBe("1.234");
	});

	it("so sánh và dấu", () => {
		expect(dec.cmp("1.50", "1.5")).toBe(0);
		expect(dec.cmp("2", "10")).toBe(-1);
		expect(dec.gt("100.01", 100)).toBe(true);
		expect(dec.lte("100", "100.000")).toBe(true);
		expect(dec.sign("-0.001")).toBe(-1);
		expect(dec.isZero("0.000")).toBe(true);
		expect(dec.positive("-3")).toBe("0");
		expect(dec.positive("3.5")).toBe("3.5");
		expect(dec.max("1", "2")).toBe("2");
		expect(dec.min("1", "2")).toBe("1");
		expect(dec.abs("-4.2")).toBe("4.2");
		expect(dec.neg("4.2")).toBe("-4.2");
	});
});
