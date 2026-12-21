import { describe, expect, it } from "vitest";
import { defaultCopyDate } from "./components/bom-actions";
import { inEffect } from "./components/bom-versions-card";

describe("defaultCopyDate", () => {
	it("lấy hôm nay khi bản đang dùng đã bắt đầu", () => {
		expect(
			defaultCopyDate(
				[{ status: "ACTIVE", effective_from: "2026-12-01" }],
				"2026-12-21",
			),
		).toBe("2026-12-21");
	});

	it("lấy ngày sau bản đang dùng muộn nhất khi bản đó chưa tới", () => {
		expect(
			defaultCopyDate(
				[
					{ status: "ACTIVE", effective_from: "2026-12-01" },
					{ status: "ACTIVE", effective_from: "2026-12-31" },
					{ status: "OBSOLETE", effective_from: "2027-02-01" },
				],
				"2026-12-21",
			),
		).toBe("2027-01-01");
	});

	it("không có bản đang dùng thì lấy hôm nay", () => {
		expect(defaultCopyDate([], "2026-12-21")).toBe("2026-12-21");
	});
});

describe("inEffect", () => {
	const bom = {
		status: "ACTIVE" as const,
		effective_from: "2026-12-01",
		effective_to: "2027-01-01",
	};

	it("tính ngày kết thúc là ngày đầu tiên hết hiệu lực", () => {
		expect(inEffect(bom, "2026-12-31")).toBe(true);
		expect(inEffect(bom, "2027-01-01")).toBe(false);
		expect(inEffect({ ...bom, status: "DRAFT" }, "2026-12-15")).toBe(false);
	});
});
