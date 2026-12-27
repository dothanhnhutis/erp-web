import * as z from "zod";
import type { EquipmentLogInput, EquipmentLogKind } from "#/api/equipment-api";
import { fromDateTimeLocal, toDateTimeLocal } from "#/lib/format";
import { optionalTextSchema } from "#/lib/master-data";
import { isPeriodic } from "./constants";

export const emptyLog = () => ({
	kind: "",
	performed_at: toDateTimeLocal(new Date().toISOString()),
	details: "",
	reading: "",
	passed: "true",
	next_due_on: "",
});

export type LogValues = ReturnType<typeof emptyLog>;

export const asksNextDue = (v: LogValues) =>
	isPeriodic(v.kind) && v.passed === "true";

export const logSchema = z
	.object({
		kind: z.string().min(1, "Chọn việc đã làm"),
		performed_at: z.string().min(1, "Chọn thời điểm làm"),
		details: z
			.string()
			.max(2000, "Nội dung đã làm tối đa 2000 ký tự")
			.refine((v) => !!v.trim(), "Nhập nội dung đã làm"),
		reading: optionalTextSchema(255, "Số đo"),
		passed: z.string().min(1, "Chọn kết quả"),
		next_due_on: z.string(),
	})
	.superRefine((v, ctx) => {
		if (v.next_due_on && v.next_due_on <= v.performed_at.slice(0, 10))
			ctx.addIssue({
				code: "custom",
				path: ["next_due_on"],
				message: "Hạn lần tới phải sau ngày làm",
			});
	});

export const toLogInput = (v: LogValues): EquipmentLogInput => ({
	kind: v.kind as EquipmentLogKind,
	performed_at: fromDateTimeLocal(v.performed_at) ?? new Date().toISOString(),
	details: v.details.trim(),
	reading: v.reading.trim() || null,
	passed: v.passed === "true",
	next_due_on: asksNextDue(v) ? v.next_due_on || null : null,
});
