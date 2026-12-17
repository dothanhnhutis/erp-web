import { describe, expect, it } from "vitest";
import { daysLate } from "#/features/vendor-payments/components/due-text";
import { dec } from "#/lib/decimal";
import { agingBuckets, overdueTotal } from "./aging";

const amounts = {
	outstanding: "136.6",
	not_due: "1",
	overdue_1_30: "0.1",
	overdue_31_60: "0.2",
	overdue_61_90: "30.3",
	overdue_over_90: "100",
	no_due_date: "5",
	advance: "20",
	net: "116.6",
};

describe("tuổi nợ", () => {
	it("quá hạn không tính nợ chưa đến hạn và nợ không hạn", () => {
		expect(overdueTotal(amounts)).toBe("130.6");
	});

	it("các cột tuổi nợ cộng lại bằng tổng còn nợ", () => {
		expect(dec.sum(agingBuckets.map((b) => amounts[b.key]))).toBe(
			amounts.outstanding,
		);
	});

	it("số ngày trễ tính theo ngày lịch", () => {
		expect(daysLate("2026-12-16", "2026-12-17")).toBe(1);
		expect(daysLate("2026-12-17", "2026-12-17")).toBe(0);
		expect(daysLate("2027-01-01", "2026-12-17")).toBe(-15);
	});
});
