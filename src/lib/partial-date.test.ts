import { describe, expect, it } from "vitest";
import {
	comparePartialDate,
	expiryAfterMfg,
	formatPartialDate,
	isMonthOnly,
	isValidPartialDate,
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
});
