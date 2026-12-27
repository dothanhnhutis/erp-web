import * as z from "zod";
import type {
	BatchStep,
	StepPlan,
	StepPlanInput,
	StepResultInput,
	StepSection,
} from "#/api/quality-api";
import { fromDateTimeLocal, toDateTimeLocal } from "#/lib/format";
import {
	isValidDecimal,
	normalizeDecimal,
	optionalTextSchema,
} from "#/lib/master-data";
import { judgeValue } from "./constants";
import {
	type CriterionValues,
	emptyCriterion,
	stepSchema,
	toCriterion,
	toCriterionValues,
} from "./spec-form";

export const MAX_STEPS = 200;

export type StepValues = CriterionValues & { section: StepSection };

export const stepsFormSchema = z.object({
	criteria: z
		.array(stepSchema)
		.max(MAX_STEPS, `Mỗi công thức tối đa ${MAX_STEPS} bước`),
});

export const newStepSchema = z.object({ step: stepSchema });

export const emptyStep = (section: StepSection = "STEP"): StepValues => ({
	...emptyCriterion(section === "IN_PROCESS" ? "NUMERIC" : "QUALITATIVE"),
	section,
});

export const toStepValues = (step: StepPlan): StepValues => ({
	...toCriterionValues(step),
	section: step.section,
});

export const toStepInput = (v: StepValues): StepPlanInput => ({
	section: v.section,
	criterion: toCriterion(v),
});

const check = (name: string, expected: string): StepValues => ({
	...emptyStep("CLEARANCE"),
	name,
	expected,
});

export const suggestedSteps = (phases: string[]): StepValues[] => [
	check("Khu vực sản xuất", "Sạch, không còn vật tư, nhãn, hồ sơ của lô trước"),
	check("Thiết bị, dụng cụ", "Sạch, còn trong hạn vệ sinh, có nhãn tình trạng"),
	check(
		"Nguyên liệu, bao bì",
		"Đúng lệnh, đúng mã, đúng lô, đúng lượng đã cân",
	),
	...(phases.length > 0
		? phases.map((code) => `Pha ${code}`)
		: ["Chiết rót – đóng gói"]
	).map((name) => ({
		...emptyStep("STEP"),
		name,
		expected: "Thực hiện theo mô tả quy trình trong lệnh",
	})),
];

export const toResultValues = (s: BatchStep) => ({
	value: s.value ?? "",
	observed: s.observed ?? "",
	passed: s.passed,
	equipment: s.equipment ?? "",
	started_at: toDateTimeLocal(s.started_at),
	ended_at: toDateTimeLocal(s.ended_at),
	reason: "",
});

export type StepResultValues = ReturnType<typeof toResultValues>;

export const stepOutcome = (step: BatchStep, v: StepResultValues) =>
	step.kind === "NUMERIC"
		? judgeValue(step, normalizeDecimal(v.value))
		: v.passed;

export const stepResultSchema = (step: BatchStep) =>
	z
		.object({
			value: z.string(),
			observed: optionalTextSchema(500, "Ghi nhận thực tế"),
			passed: z.boolean().nullable(),
			equipment: optionalTextSchema(255, "Thiết bị sử dụng"),
			started_at: z.string(),
			ended_at: z.string(),
			reason: optionalTextSchema(1000, "Lý do sửa"),
		})
		.superRefine((v, ctx) => {
			const issue = (path: string, message: string) =>
				ctx.addIssue({ code: "custom", path: [path], message });
			const numeric = step.kind === "NUMERIC";
			if (
				numeric &&
				!isValidDecimal(v.value, { scale: 6, intDigits: 12, allowZero: true })
			) {
				issue("value", "Nhập kết quả đo");
				return;
			}
			if (!numeric && v.passed === null) issue("passed", "Chọn kết luận");
			if (stepOutcome(step, v) === false && !v.observed.trim())
				issue("observed", "Không đạt thì ghi rõ thực tế thế nào");
			if (v.started_at && v.ended_at && v.ended_at < v.started_at)
				issue("ended_at", "Không được trước giờ bắt đầu");
			if (step.done && !v.reason.trim()) issue("reason", "Nhập lý do sửa");
		});

export const toResultInput = (
	step: BatchStep,
	v: StepResultValues,
): StepResultInput => ({
	value: step.kind === "NUMERIC" ? normalizeDecimal(v.value) || null : null,
	observed: v.observed.trim() || null,
	passed: step.kind === "QUALITATIVE" ? v.passed : null,
	equipment: v.equipment.trim() || null,
	started_at: fromDateTimeLocal(v.started_at) ?? null,
	ended_at: fromDateTimeLocal(v.ended_at) ?? null,
	reason: v.reason.trim() || null,
});
