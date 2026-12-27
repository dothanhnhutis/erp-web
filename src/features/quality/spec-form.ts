import * as z from "zod";
import type {
	Criterion,
	CriterionKind,
	ItemSpecContent,
	ItemSpecDetail,
} from "#/api/quality-api";
import type { ItemOption } from "#/features/items/components/item-combobox";
import { dec } from "#/lib/decimal";
import {
	isValidDecimal,
	normalizeDecimal,
	optionalTextSchema,
} from "#/lib/master-data";

export const MAX_CRITERIA = 100;

const limit = { scale: 6, intDigits: 12, allowZero: true };

export type CriterionValues = {
	key: string;
	name: string;
	method: string;
	kind: CriterionKind;
	min_value: string;
	max_value: string;
	unit: string;
	expected: string;
};

export type SpecFormValues = {
	item: ItemOption | null;
	sampling: string;
	notes: string;
	criteria: CriterionValues[];
};

let seq = 0;
export const newKey = () => {
	seq += 1;
	return `c${seq}`;
};

export const emptyCriterion = (
	kind: CriterionKind = "NUMERIC",
): CriterionValues => ({
	key: newKey(),
	name: "",
	method: "",
	kind,
	min_value: "",
	max_value: "",
	unit: "",
	expected: "",
});

export const toCriterionValues = (c: Criterion): CriterionValues => ({
	key: newKey(),
	name: c.name,
	method: c.method ?? "",
	kind: c.kind,
	min_value: c.min_value ?? "",
	max_value: c.max_value ?? "",
	unit: c.unit ?? "",
	expected: c.expected ?? "",
});

export const toSpecValues = (spec?: ItemSpecDetail): SpecFormValues => ({
	item: null,
	sampling: spec?.sampling ?? "",
	notes: spec?.notes ?? "",
	criteria: spec ? spec.criteria.map(toCriterionValues) : [emptyCriterion()],
});

const validLimit = (v: string) =>
	normalizeDecimal(v) === "" || isValidDecimal(v, limit);

const criterionRow = z.object({
	key: z.string(),
	name: z.string().trim().min(1, "Nhập tên").max(255, "Tên tối đa 255 ký tự"),
	method: optionalTextSchema(255, "Phương pháp thử"),
	kind: z.enum(["NUMERIC", "QUALITATIVE"]),
	min_value: z.string(),
	max_value: z.string(),
	unit: optionalTextSchema(50, "Đơn vị"),
	expected: optionalTextSchema(500, "Yêu cầu"),
});

function checkCriterion(c: z.infer<typeof criterionRow>, ctx: z.RefinementCtx) {
	const issue = (path: string, message: string) =>
		ctx.addIssue({ code: "custom", path: [path], message });
	if (c.kind === "QUALITATIVE") {
		if (!c.expected.trim()) issue("expected", "Nhập yêu cầu");
		return;
	}
	const min = normalizeDecimal(c.min_value);
	const max = normalizeDecimal(c.max_value);
	if (!validLimit(c.min_value)) issue("min_value", "Số không hợp lệ");
	else if (!validLimit(c.max_value)) issue("max_value", "Số không hợp lệ");
	else if (!min && !max) issue("min_value", "Nhập ít nhất một giới hạn");
	else if (min && max && dec.cmp(min, max) > 0)
		issue("max_value", "Phải từ giới hạn dưới trở lên");
}

const criterionSchema = criterionRow.superRefine(checkCriterion);

export const stepSchema = criterionRow
	.extend({ section: z.enum(["CLEARANCE", "STEP", "IN_PROCESS"]) })
	.superRefine(checkCriterion);

export const specFormSchema = z.object({
	item: z.custom<ItemOption | null>(),
	sampling: optionalTextSchema(1000, "Cách lấy mẫu"),
	notes: optionalTextSchema(2000, "Ghi chú"),
	criteria: z
		.array(criterionSchema)
		.max(MAX_CRITERIA, `Tiêu chuẩn tối đa ${MAX_CRITERIA} chỉ tiêu`),
});

export const newSpecFormSchema = specFormSchema.extend({
	item: z
		.custom<ItemOption | null>()
		.refine((v) => !!v, "Vui lòng chọn hàng hoá"),
});

const orNull = (v: string) => v.trim() || null;

export function toCriterion(c: CriterionValues): Criterion {
	const numeric = c.kind === "NUMERIC";
	return {
		name: c.name.trim(),
		method: orNull(c.method),
		kind: c.kind,
		min_value: numeric ? normalizeDecimal(c.min_value) || null : null,
		max_value: numeric ? normalizeDecimal(c.max_value) || null : null,
		unit: numeric ? orNull(c.unit) : null,
		expected: numeric ? null : orNull(c.expected),
	};
}

export const toSpecInput = (v: SpecFormValues): ItemSpecContent => ({
	sampling: orNull(v.sampling),
	notes: orNull(v.notes),
	criteria: v.criteria.map(toCriterion),
});
