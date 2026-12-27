import { describe, expect, it } from "vitest";
import type { BatchStep } from "#/api/quality-api";
import {
	stepResultSchema,
	stepsFormSchema,
	suggestedSteps,
	toResultInput,
	toResultValues,
} from "./step-form";

const step = (over: Partial<BatchStep> = {}): BatchStep => ({
	id: "s1",
	line_no: 1,
	section: "IN_PROCESS",
	name: "pH",
	method: null,
	kind: "NUMERIC",
	min_value: "5",
	max_value: "6",
	unit: null,
	expected: null,
	from_bom: true,
	value: null,
	observed: null,
	passed: null,
	equipment: null,
	started_at: null,
	ended_at: null,
	done: null,
	checked: null,
	correction_reason: null,
	...over,
});

const errors = (s: BatchStep, over: object) =>
	stepResultSchema(s)
		.safeParse({ ...toResultValues(s), ...over })
		.error?.issues.map((i) => i.path[0]) ?? [];

describe("ghi bước hồ sơ lô", () => {
	it("đòi ghi thực tế khi kết quả ngoài giới hạn", () => {
		expect(errors(step(), {})).toEqual(["value"]);
		expect(errors(step(), { value: "5,5" })).toEqual([]);
		expect(errors(step(), { value: "8" })).toEqual(["observed"]);
		expect(errors(step(), { value: "8", observed: "Thêm axit" })).toEqual([]);
	});

	it("đòi kết luận với bước quan sát và lý do khi sửa", () => {
		const look = step({
			kind: "QUALITATIVE",
			min_value: null,
			expected: "Tan",
		});
		expect(errors(look, {})).toEqual(["passed"]);
		const by = { id: "u", username: "An", email: "a@b.c" };
		const done = { ...look, passed: true, done: { by, at: "2026-12-27" } };
		expect(errors(done, {})).toEqual(["reason"]);
		expect(errors(done, { reason: "Ghi nhầm" })).toEqual([]);
	});

	it("không nhận giờ kết thúc trước giờ bắt đầu", () => {
		expect(
			errors(step(), {
				value: "5",
				started_at: "2026-12-27T10:00",
				ended_at: "2026-12-27T09:00",
			}),
		).toEqual(["ended_at"]);
	});

	it("chỉ gửi kết luận của bước quan sát, máy chủ tự kết luận bước đo", () => {
		const values = { ...toResultValues(step()), value: "5,5", passed: true };
		expect(toResultInput(step(), values)).toMatchObject({
			value: "5.5",
			passed: null,
			reason: null,
		});
	});
});

describe("bước gợi ý của công thức", () => {
	it("có kiểm tra trước sản xuất và một bước mỗi pha", () => {
		const steps = suggestedSteps(["A", "B"]);
		expect(steps.map((s) => s.name).slice(3)).toEqual(["Pha A", "Pha B"]);
		expect(stepsFormSchema.safeParse({ criteria: steps }).success).toBe(true);
		expect(suggestedSteps([]).at(-1)?.name).toBe("Chiết rót – đóng gói");
	});
});
