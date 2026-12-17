import { expect, it } from "vitest";
import { yearRange } from "./range";

it("khoảng một năm không vượt giới hạn 12 tháng", () => {
	expect(yearRange("2026-12-17")).toEqual({
		from: "2025-12-18",
		to: "2026-12-17",
	});
	expect(yearRange("2028-02-29").from).toBe("2027-03-02");
});
