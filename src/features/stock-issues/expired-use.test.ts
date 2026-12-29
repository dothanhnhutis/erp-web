import { describe, expect, it } from "vitest";
import { needsExpiredUse } from "./expired-use";

const lot = {
	status: "RELEASED",
	is_expired: false,
	retest_date: null,
} as const;

describe("needsExpiredUse", () => {
	it("lô còn hạn dùng bình thường", () => {
		expect(needsExpiredUse(lot, "2026-12-29")).toBe(false);
		expect(
			needsExpiredUse({ ...lot, retest_date: "2026-12-30" }, "2026-12-29"),
		).toBe(false);
	});

	it("hết hạn, tới ngày đánh giá lại hoặc đang chờ đánh giá lại", () => {
		expect(needsExpiredUse({ ...lot, is_expired: true })).toBe(true);
		expect(
			needsExpiredUse({ ...lot, retest_date: "2026-12-29" }, "2026-12-29"),
		).toBe(true);
		expect(needsExpiredUse({ ...lot, status: "RETEST" })).toBe(true);
	});

	it("lô biệt trữ hoặc bị loại thì không dùng được", () => {
		expect(
			needsExpiredUse({ ...lot, status: "QUARANTINE", is_expired: true }),
		).toBe(false);
		expect(
			needsExpiredUse({ ...lot, status: "REJECTED", is_expired: true }),
		).toBe(false);
	});
});
