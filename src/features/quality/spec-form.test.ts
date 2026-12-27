import { describe, expect, it } from "vitest";
import { criterionLimit, isInvolved, judgeValue } from "./constants";
import { emptyCriterion, specFormSchema, toSpecInput } from "./spec-form";

const numeric = {
	kind: "NUMERIC" as const,
	min_value: "5.5",
	max_value: "7",
	unit: null,
	expected: null,
};

describe("tiêu chuẩn chất lượng", () => {
	it("hiện giới hạn theo từng kiểu chỉ tiêu", () => {
		expect(criterionLimit(numeric)).toBe("5,5 – 7");
		expect(criterionLimit({ ...numeric, max_value: null, unit: "%" })).toBe(
			"≥ 5,5 %",
		);
		expect(criterionLimit({ ...numeric, min_value: null })).toBe("≤ 7");
		expect(
			criterionLimit({ ...numeric, kind: "QUALITATIVE", expected: "Trong" }),
		).toBe("Trong");
	});

	it("kết luận kể cả đúng bằng giới hạn", () => {
		expect(judgeValue(numeric, "5.5")).toBe(true);
		expect(judgeValue(numeric, "7.0")).toBe(true);
		expect(judgeValue(numeric, "7.01")).toBe(false);
		expect(judgeValue(numeric, "")).toBeNull();
	});

	it("chỉ tiêu đo được cần giới hạn, chỉ tiêu quan sát cần yêu cầu", () => {
		const parse = (patch: object) =>
			specFormSchema.safeParse({
				item: null,
				sampling: "",
				notes: "",
				criteria: [{ ...emptyCriterion(), name: "pH", ...patch }],
			}).success;
		expect(parse({})).toBe(false);
		expect(parse({ min_value: "5" })).toBe(true);
		expect(parse({ min_value: "8", max_value: "7" })).toBe(false);
		expect(parse({ kind: "QUALITATIVE" })).toBe(false);
		expect(parse({ kind: "QUALITATIVE", expected: "Trong" })).toBe(true);
	});

	it("không gửi phần của kiểu chỉ tiêu khác", () => {
		const [c] = toSpecInput({
			item: null,
			sampling: " ",
			notes: "",
			criteria: [
				{
					...emptyCriterion("QUALITATIVE"),
					name: " Màu ",
					min_value: "3",
					unit: "%",
					expected: "Không màu",
				},
			],
		}).criteria;
		expect(c).toEqual({
			name: "Màu",
			method: null,
			kind: "QUALITATIVE",
			min_value: null,
			max_value: null,
			unit: null,
			expected: "Không màu",
		});
	});

	it("người lập hoặc người gửi duyệt không được tự duyệt", () => {
		const user = (id: string) => ({ id, username: id, email: "" });
		const doc = {
			created_by: user("a"),
			submitted: { by: user("b"), at: "" },
		};
		expect(isInvolved({ id: "a" }, doc)).toBe(true);
		expect(isInvolved({ id: "b" }, doc)).toBe(true);
		expect(isInvolved({ id: "c" }, doc)).toBe(false);
	});
});
