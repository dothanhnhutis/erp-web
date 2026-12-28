import { describe, expect, it } from "vitest";
import { moveItem, reorderLines } from "./reorder";

const ids = ["a", "b", "c", "d"];

describe("sắp xếp dòng phiếu", () => {
	it("kéo lên, kéo xuống và về hai đầu", () => {
		expect(moveItem(ids, 3, 1)).toEqual(["a", "d", "b", "c"]);
		expect(moveItem(ids, 0, 2)).toEqual(["b", "c", "a", "d"]);
		expect(moveItem(ids, 3, 0)).toEqual(["d", "a", "b", "c"]);
		expect(moveItem(ids, 0, 3)).toEqual(["b", "c", "d", "a"]);
		expect(moveItem(ids, 9, 0)).toEqual(ids);
		expect(ids).toEqual(["a", "b", "c", "d"]);
	});

	it("đánh số lại từ 1 và giữ nguyên nội dung dòng", () => {
		const doc = {
			total_amount: "9",
			lines: [
				{ id: "a", line_no: 1, unit_price: "10" },
				{ id: "c", line_no: 3, unit_price: "30" },
				{ id: "d", line_no: 4, unit_price: "40" },
			],
		};
		const next = reorderLines(doc, ["d", "a", "c"]);
		expect(next.lines).toEqual([
			{ id: "d", line_no: 1, unit_price: "40" },
			{ id: "a", line_no: 2, unit_price: "10" },
			{ id: "c", line_no: 3, unit_price: "30" },
		]);
		expect(next.total_amount).toBe("9");
	});
});
