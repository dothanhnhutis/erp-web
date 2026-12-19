import { describe, expect, it } from "vitest";
import {
	comparePartialDate,
	convertPartialDate,
	expiryAfterMfg,
	formatPartialDate,
	initialMonthMode,
	isMonthOnly,
	isValidPartialDate,
	maskTypedPartialDate,
	parseTypedPartialDate,
	samePrecision,
	typedPartialDate,
} from "./partial-date";

describe("PartialDate", () => {
	it("nhận ngày đầy đủ hoặc chỉ tháng", () => {
		expect(isValidPartialDate("2027-03-15")).toBe(true);
		expect(isValidPartialDate("2027-03")).toBe(true);
		expect(isValidPartialDate("2027-02-30")).toBe(false);
		expect(isValidPartialDate("2027-13")).toBe(false);
		expect(isValidPartialDate("03/2027")).toBe(false);
		expect(isMonthOnly("2027-03")).toBe(true);
		expect(isMonthOnly("2027-03-01")).toBe(false);
	});

	it("hiển thị", () => {
		expect(formatPartialDate("2027-03")).toBe("03/2027");
		expect(formatPartialDate("2027-03-15")).toBe("15/03/2027");
		expect(formatPartialDate(null)).toBe("—");
	});

	it("so sánh: tháng tính là ngày 01", () => {
		expect(comparePartialDate("2027-03", "2027-03-01")).toBe(0);
		expect(comparePartialDate("2027-03", "2027-02-28")).toBeGreaterThan(0);
	});

	it("HSD phải sau NSX", () => {
		expect(expiryAfterMfg("2026-06", "2028-06-30")).toBe(true);
		expect(expiryAfterMfg("2026-06-15", "2026-06")).toBe(false);
		expect(expiryAfterMfg("", "2026-06")).toBe(true);
	});

	it("đọc ngày gõ bằng bàn phím theo kiểu đang chọn", () => {
		expect(parseTypedPartialDate("15/03/2027", false)).toBe("2027-03-15");
		expect(parseTypedPartialDate("5-3-2027", false)).toBe("2027-03-05");
		expect(parseTypedPartialDate("15032027", false)).toBe("2027-03-15");
		expect(parseTypedPartialDate("30/02/2027", false)).toBeNull();
		expect(parseTypedPartialDate("03/2027", false)).toBeNull();
		expect(parseTypedPartialDate("3/2027", true)).toBe("2027-03");
		expect(parseTypedPartialDate("032027", true)).toBe("2027-03");
		expect(parseTypedPartialDate("13/2027", true)).toBeNull();
		expect(parseTypedPartialDate("15/03/2027", true)).toBeNull();
		expect(typedPartialDate("2027-03-15")).toBe("15/03/2027");
		expect(typedPartialDate("15/03")).toBe("15/03");
		expect(typedPartialDate("")).toBe("");
	});

	it("ngày sản xuất và hạn dùng cùng một kiểu", () => {
		expect(convertPartialDate("2027-03-15", true)).toBe("2027-03");
		expect(convertPartialDate("2027-03", false)).toBe("2027-03-01");
		expect(convertPartialDate("2027-03", true)).toBe("2027-03");
		expect(convertPartialDate("15/03", true)).toBe("");
		expect(samePrecision("2026-03", "2028-03")).toBe(true);
		expect(samePrecision("2026-03-01", "2028-03")).toBe(false);
		expect(samePrecision("", "2028-03")).toBe(true);
		expect(initialMonthMode("2026-03-01", "2028-03")).toBe(true);
		expect(initialMonthMode("2026-03", null)).toBe(true);
		expect(initialMonthMode(null, null)).toBe(false);
	});

	it("tự chèn dấu / khi gõ số", () => {
		const month = (raw: string, deleting = false) =>
			maskTypedPartialDate(raw, true, deleting);
		const day = (raw: string, deleting = false) =>
			maskTypedPartialDate(raw, false, deleting);
		expect(month("0")).toBe("0");
		expect(month("02")).toBe("02/");
		expect(month("022026")).toBe("02/2026");
		expect(month("0220261")).toBe("02/2026");
		expect(month("02//")).toBe("02/");
		expect(month("3/")).toBe("03/");
		expect(month("02", true)).toBe("02");
		expect(month("02/202", true)).toBe("02/202");
		expect(month("ab02x")).toBe("02/");
		expect(day("15")).toBe("15/");
		expect(day("1503")).toBe("15/03/");
		expect(day("15032026")).toBe("15/03/2026");
		expect(day("15/03/2026")).toBe("15/03/2026");
		expect(day("5/3/2026")).toBe("05/03/2026");
		expect(day("15/03", true)).toBe("15/03");
		expect(parseTypedPartialDate(month("022026"), true)).toBe("2026-02");
	});
});
