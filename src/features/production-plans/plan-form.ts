import type {
	PlanInput,
	ProductionPlanDetail,
} from "#/api/production-plan-api";
import type { BomOption } from "#/features/boms/components/bom-combobox";
import type { ItemOption } from "#/features/items/components/item-combobox";
import { isValidDecimal, normalizeDecimal } from "#/lib/master-data";
import { MAX_PLAN_LINES, PLAN_QTY_LIMIT, PLAN_QTY_MESSAGE } from "./constants";

export type PlanLineValue = {
	key: string;
	item: ItemOption | null;
	bom: BomOption | null;
	qty: string;
	uom_id: string;
	planned_date: string;
	notes: string;
};

export type PlanFormValue = {
	title: string;
	include_incoming: boolean;
	include_min_stock: boolean;
	notes: string;
	lines: PlanLineValue[];
};

let seq = 0;
export const newKey = () => {
	seq += 1;
	return `line-${seq}`;
};

export function emptyLine(plannedDate: string): PlanLineValue {
	return {
		key: newKey(),
		item: null,
		bom: null,
		qty: "",
		uom_id: "",
		planned_date: plannedDate,
		notes: "",
	};
}

export function planFormValue(
	plan: ProductionPlanDetail | undefined,
	today: string,
): PlanFormValue {
	if (!plan)
		return {
			title: "",
			include_incoming: true,
			include_min_stock: true,
			notes: "",
			lines: [emptyLine(today)],
		};
	return {
		title: plan.title ?? "",
		include_incoming: plan.include_incoming,
		include_min_stock: plan.include_min_stock,
		notes: plan.notes ?? "",
		lines: plan.lines.map((l) => ({
			key: l.id,
			item: l.item,
			bom: {
				id: l.bom.id,
				version: l.bom.version,
				status: l.bom.status,
				effective_from: l.bom_effective_from,
				effective_to: l.bom_effective_to,
			},
			qty: l.qty,
			uom_id: l.uom_id,
			planned_date: l.planned_date,
			notes: l.notes ?? "",
		})),
	};
}

export function planFormErrors(value: PlanFormValue): string[] {
	const errors: string[] = [];
	if (value.title.trim().length > 200)
		errors.push("Tên kế hoạch tối đa 200 ký tự");
	if (value.notes.length > 2000) errors.push("Ghi chú tối đa 2000 ký tự");
	if (value.lines.length === 0)
		errors.push("Kế hoạch phải có ít nhất một dòng sản phẩm");
	if (value.lines.length > MAX_PLAN_LINES)
		errors.push(`Kế hoạch tối đa ${MAX_PLAN_LINES} dòng`);
	value.lines.forEach((l, i) => {
		const n = i + 1;
		if (!l.item) errors.push(`Dòng ${n}: chọn hàng cần sản xuất`);
		else if (!l.bom) errors.push(`Dòng ${n}: chọn công thức`);
		if (!isValidDecimal(l.qty, PLAN_QTY_LIMIT))
			errors.push(`Dòng ${n}: ${PLAN_QTY_MESSAGE}`);
		if (!l.planned_date) errors.push(`Dòng ${n}: chọn ngày dự kiến`);
		if (l.notes.length > 500)
			errors.push(`Dòng ${n}: ghi chú tối đa 500 ký tự`);
	});
	return errors;
}

export function toPlanInput(
	value: PlanFormValue,
	revision?: number,
): PlanInput {
	return {
		revision,
		title: value.title.trim() || null,
		include_incoming: value.include_incoming,
		include_min_stock: value.include_min_stock,
		notes: value.notes.trim() || null,
		lines: value.lines.map((l) => ({
			bom_id: l.bom?.id ?? "",
			qty: normalizeDecimal(l.qty),
			uom_id: l.uom_id || null,
			planned_date: l.planned_date,
			notes: l.notes.trim() || null,
		})),
	};
}
