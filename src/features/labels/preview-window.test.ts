import { describe, expect, it } from "vitest";
import { paginateLabels } from "./components/label-sheet";
import { layoutById } from "./layouts";
import { pageWindow } from "./preview-window";

const layout = (id: string) => {
	const found = layoutById(id);
	if (!found) throw new Error(id);
	return found;
};
const ids = (n: number) => Array.from({ length: n }, (_, i) => `n${i + 1}`);

describe("cửa sổ trang xem trước", () => {
	it("chỉ vẽ các trang quanh chỗ đang xem", () => {
		expect(pageWindow(0, 0.98, 9)).toEqual({ current: 0, first: 0, last: 1 });
		expect(pageWindow(4, 0.98, 9)).toEqual({ current: 4, first: 3, last: 5 });
		expect(pageWindow(5000, 3, 20000)).toEqual({
			current: 5000,
			first: 4999,
			last: 5004,
		});
	});

	it("không vượt quá trang đầu và trang cuối", () => {
		expect(pageWindow(-0.5, 1, 3).first).toBe(0);
		expect(pageWindow(8, 1, 9)).toEqual({ current: 8, first: 7, last: 8 });
		expect(pageWindow(0, 1, 1)).toEqual({ current: 0, first: 0, last: 0 });
	});
});

describe("chia trang nhãn", () => {
	it("chia đủ mọi nhãn, không dừng ở 24 nhãn đầu", () => {
		const pages = paginateLabels({
			layout: layout("a4-3x8"),
			labels: ids(60),
			copies: 1,
		});
		expect(pages.map((p) => p.length)).toEqual([24, 24, 12]);
		expect(pages[2][11]).toBe("n60");
	});

	it("tính cả ô bắt đầu và số bản", () => {
		const pages = paginateLabels({
			layout: layout("a5-2x4"),
			labels: ids(5),
			copies: 2,
			startAt: 4,
		});
		expect(pages).toHaveLength(2);
		expect(pages[0]).toEqual([null, null, null, "n1", "n1", "n2", "n2", "n3"]);
		expect(pages[1]).toEqual(["n3", "n4", "n4", "n5", "n5"]);
	});
});
