import { describe, expect, it, vi } from "vitest";
import {
	enumSearch,
	formatSort,
	listSearchSchema,
	listSearchSetters,
	parseSort,
} from "./list-search";

describe("parseSort / formatSort", () => {
	it("đọc cú pháp sort của BE", () => {
		expect(parseSort("code,created_at:desc")).toEqual([
			{ id: "code", desc: false },
			{ id: "created_at", desc: true },
		]);
		expect(parseSort(undefined)).toEqual([]);
		expect(parseSort(" a , ,b:DESC ")).toEqual([
			{ id: "a", desc: false },
			{ id: "b", desc: true },
		]);
	});

	it("tối đa 3 cột", () => {
		expect(parseSort("a,b,c,d")).toHaveLength(3);
		expect(
			formatSort([
				{ id: "a", desc: false },
				{ id: "b", desc: true },
				{ id: "c", desc: false },
				{ id: "d", desc: false },
			]),
		).toBe("a:asc,b:desc,c:asc");
	});

	it("rỗng → bỏ khỏi URL", () => {
		expect(formatSort([])).toBeUndefined();
	});

	it("đi vòng ổn định", () => {
		const sort = "code:asc,name:desc";
		expect(formatSort(parseSort(sort))).toBe(sort);
	});
});

describe("search schema", () => {
	it("bỏ qua giá trị sai thay vì lỗi", () => {
		expect(
			listSearchSchema.parse({ page: "abc", page_size: 1000, q: "x" }),
		).toEqual({ page: undefined, page_size: undefined, q: "x" });
	});

	it("enumSearch", () => {
		const schema = enumSearch(["A", "B"]);
		expect(schema.parse("A")).toBe("A");
		expect(schema.parse("C")).toBeUndefined();
		expect(schema.parse(undefined)).toBeUndefined();
	});
});

describe("listSearchSetters", () => {
	type S = { page?: number; q?: string; status?: string };
	const run = (fn: (s: ReturnType<typeof listSearchSetters<S>>) => void) => {
		const navigate = vi.fn();
		fn(listSearchSetters<S>(navigate));
		const { search, replace } = navigate.mock.calls[0][0];
		return { next: search({ page: 3, q: "a" }), replace };
	};

	it("setSearch gộp và giữ trang", () => {
		expect(run((s) => s.setSearch({ page: 4 }))).toEqual({
			next: { page: 4, q: "a" },
			replace: true,
		});
	});

	it("setFilter về trang 1", () => {
		expect(run((s) => s.setFilter({ status: "DRAFT" })).next).toEqual({
			page: undefined,
			q: "a",
			status: "DRAFT",
		});
	});
});
