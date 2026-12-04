import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	lastMonthRange,
	monthRange,
	thisMonthRange,
	thisQuarterRange,
	thisYearRange,
} from "./constants";

describe("khoảng ngày báo cáo", () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});
	afterEach(() => {
		vi.useRealTimers();
	});

	it("theo giờ Việt Nam", () => {
		// 2027-01-01 01:00 giờ VN = 2026-12-31 18:00 UTC
		vi.setSystemTime(new Date("2026-12-31T18:00:00Z"));
		expect(thisMonthRange()).toEqual({ from: "2027-01-01", to: "2027-01-01" });
		expect(lastMonthRange()).toEqual({ from: "2026-12-01", to: "2026-12-31" });
	});

	it("quý / năm", () => {
		vi.setSystemTime(new Date("2026-08-15T05:00:00Z"));
		expect(thisQuarterRange()).toEqual({
			from: "2026-07-01",
			to: "2026-08-15",
		});
		expect(thisYearRange()).toEqual({ from: "2026-01-01", to: "2026-08-15" });
	});

	it("tháng → cả tháng (năm nhuận)", () => {
		expect(monthRange("2028-02")).toEqual({
			from: "2028-02-01",
			to: "2028-02-29",
		});
		expect(monthRange("2026-11")).toEqual({
			from: "2026-11-01",
			to: "2026-11-30",
		});
	});
});
