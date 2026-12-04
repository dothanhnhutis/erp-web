import * as z from "zod";
import type { BomContentInput, BomDetail, UpdateBomInput } from "#/api/bom-api";
import type { ProductionType } from "#/api/production-order-api";
import type { ItemOption } from "#/features/items/components/item-combobox";
import { dec } from "#/lib/decimal";
import { todayVN } from "#/lib/format";
import {
	isValidDecimal,
	normalizeDecimal,
	sameDecimal,
} from "#/lib/master-data";
import {
	BOM_QTY_LIMIT,
	BOM_QTY_MESSAGE,
	componentItemTypes,
	MAX_LINES,
	MAX_PHASES,
	outputItemTypes,
	PERCENT_LIMIT,
	PHASE_CODE_RE,
	percentToRate,
	rateToPercent,
} from "./constants";

// Giá trị form soạn công thức: phần đầu + pha + dòng. Dòng gắn pha qua `phase_key` (khoá nội bộ,
// không đổi khi sửa mã pha); lúc gửi đổi sang `phase_code`.

export type PhaseValue = {
	key: string;
	code: string;
	name: string;
	instructions: string;
};

export type LineValue = {
	key: string;
	/** null = công thức chiết rót (không pha) */
	phase_key: string | null;
	component: ItemOption | null;
	uom_id: string;
	/** Đơn vị đang lưu (hiển thị khi đơn vị đã tắt / chưa tải xong) */
	current_uom?: { id: string; code: string };
	qty: string;
	/** Hao hụt theo % */
	scrap_pct: string;
	notes: string;
};

export type BomFormValues = {
	production_type: ProductionType;
	item: ItemOption | null;
	output_qty: string;
	uom_id: string;
	current_uom?: { id: string; code: string };
	/** Hiệu suất theo % (0, 100] */
	yield_pct: string;
	effective_from: string;
	effective_to: string;
	notes: string;
	phases: PhaseValue[];
	lines: LineValue[];
};

export const newKey = () => crypto.randomUUID();

export const emptyLine = (phaseKey: string | null): LineValue => ({
	key: newKey(),
	phase_key: phaseKey,
	component: null,
	uom_id: "",
	qty: "",
	scrap_pct: "",
	notes: "",
});

/** Pha tiếp theo: A, B, C… (bỏ qua mã đã dùng) */
export function nextPhaseCode(phases: PhaseValue[]) {
	const used = new Set(phases.map((p) => p.code));
	for (let i = 0; i < 26; i++) {
		const code = String.fromCharCode(65 + i);
		if (!used.has(code)) return code;
	}
	return "";
}

export function toFormValues(bom?: BomDetail): BomFormValues {
	if (!bom) {
		const phaseKey = newKey();
		return {
			production_type: "COMPOUNDING",
			item: null,
			output_qty: "",
			uom_id: "",
			yield_pct: "100",
			effective_from: todayVN(),
			effective_to: "",
			notes: "",
			phases: [{ key: phaseKey, code: "A", name: "", instructions: "" }],
			lines: [emptyLine(phaseKey)],
		};
	}
	const phases = bom.phases.map((p) => ({
		key: newKey(),
		code: p.code,
		name: p.name,
		instructions: p.instructions ?? "",
	}));
	const keyOf = new Map(phases.map((p) => [p.code, p.key]));
	return {
		production_type: bom.production_type,
		item: bom.item,
		output_qty: bom.output_qty,
		uom_id: bom.uom_id,
		current_uom: { id: bom.uom_id, code: bom.uom_code },
		yield_pct: rateToPercent(bom.yield_rate) || "0",
		effective_from: bom.effective_from,
		effective_to: bom.effective_to ?? "",
		notes: bom.notes ?? "",
		phases,
		lines: bom.lines.map((l) => ({
			key: newKey(),
			phase_key: l.phase_code ? (keyOf.get(l.phase_code) ?? null) : null,
			component: l.component,
			uom_id: l.uom_id,
			current_uom: { id: l.uom_id, code: l.uom_code },
			qty: l.qty,
			scrap_pct: rateToPercent(l.scrap_rate),
			notes: l.notes ?? "",
		})),
	};
}

/** Nội dung gửi BE (pha theo thứ tự, dòng theo pha) */
export function toContentInput(v: BomFormValues): BomContentInput {
	const compounding = v.production_type === "COMPOUNDING";
	const codeOf = new Map(v.phases.map((p) => [p.key, p.code.trim()]));
	const order = new Map(v.phases.map((p, i) => [p.key, i]));
	const lines = compounding
		? [...v.lines].sort(
				(a, b) =>
					(order.get(a.phase_key ?? "") ?? 0) -
					(order.get(b.phase_key ?? "") ?? 0),
			)
		: v.lines;
	return {
		phases: compounding
			? v.phases.map((p) => ({
					code: p.code.trim(),
					name: p.name.trim(),
					instructions: p.instructions.trim() || null,
				}))
			: [],
		lines: lines.map((l) => ({
			phase_code: compounding ? (codeOf.get(l.phase_key ?? "") ?? null) : null,
			component_item_id: (l.component as ItemOption).id,
			uom_id: l.uom_id || undefined,
			qty: normalizeDecimal(l.qty),
			scrap_rate: percentToRate(l.scrap_pct),
			notes: l.notes.trim() || null,
		})),
	};
}

/** Nội dung đang lưu của công thức (để so có đổi không) */
export function contentOf(bom: BomDetail): BomContentInput {
	return toContentInput(toFormValues(bom));
}

/** PATCH phần đầu: chỉ trường đổi */
export function headerPatch(v: BomFormValues, bom: BomDetail): UpdateBomInput {
	const patch: UpdateBomInput = {};
	if (!sameDecimal(v.output_qty, bom.output_qty))
		patch.output_qty = normalizeDecimal(v.output_qty);
	if (v.uom_id && v.uom_id !== bom.uom_id) patch.uom_id = v.uom_id;
	const yieldRate = percentToRate(v.yield_pct);
	if (!sameDecimal(yieldRate, bom.yield_rate)) patch.yield_rate = yieldRate;
	if (v.effective_from !== bom.effective_from)
		patch.effective_from = v.effective_from;
	if ((v.effective_to || null) !== bom.effective_to)
		patch.effective_to = v.effective_to || null;
	if (v.notes.trim() !== (bom.notes ?? "")) patch.notes = v.notes.trim();
	return patch;
}

const pctOk = (v: string, max: number, allowMax: boolean) => {
	if (!isValidDecimal(v, PERCENT_LIMIT)) return false;
	return allowMax ? dec.lte(v, max) : dec.lt(v, max);
};

/** Kiểm tra ở client các luật của BE (để lỗi hiện đúng ô; BE vẫn kiểm lại) */
export const bomFormSchema = z.custom<BomFormValues>().superRefine((v, ctx) => {
	const issue = (path: (string | number)[], message: string) =>
		ctx.addIssue({ code: "custom", path, message });
	const compounding = v.production_type === "COMPOUNDING";

	// Phần đầu
	if (!v.item) issue(["item"], "Vui lòng chọn hàng ra");
	else if (!outputItemTypes[v.production_type].includes(v.item.item_type))
		issue(["item"], "Loại sản xuất này không ra được loại hàng này");
	if (!isValidDecimal(v.output_qty, BOM_QTY_LIMIT))
		issue(
			["output_qty"],
			"Lượng quy chiếu phải lớn hơn 0, tối đa 12 chữ số phần nguyên và 3 chữ số thập phân",
		);
	if (!v.uom_id) issue(["uom_id"], "Vui lòng chọn đơn vị");
	if (!pctOk(v.yield_pct, 100, true) || dec.sign(v.yield_pct) <= 0)
		issue(["yield_pct"], "Hiệu suất phải lớn hơn 0 và không quá 100%");
	if (!v.effective_from)
		issue(["effective_from"], "Vui lòng chọn ngày bắt đầu hiệu lực");
	if (v.effective_to && v.effective_to <= v.effective_from)
		issue(["effective_to"], "Ngày hết hiệu lực phải sau ngày bắt đầu");
	if (v.notes.trim().length > 2000)
		issue(["notes"], "Ghi chú tối đa 2000 ký tự");

	// Pha
	if (compounding) {
		if (v.phases.length === 0)
			issue(["phases"], "Công thức pha chế phải có ít nhất một pha");
		if (v.phases.length > MAX_PHASES)
			issue(["phases"], `Công thức tối đa ${MAX_PHASES} pha`);
		const seen = new Set<string>();
		v.phases.forEach((p, i) => {
			const code = p.code.trim();
			if (!PHASE_CODE_RE.test(code))
				issue(
					["phases", i, "code"],
					"Mã pha: chữ hoa không dấu, số, . _ - (tối đa 10 ký tự)",
				);
			else if (seen.has(code)) issue(["phases", i, "code"], "Mã pha bị trùng");
			seen.add(code);
			if (!p.name.trim() || p.name.trim().length > 200)
				issue(["phases", i, "name"], "Nhập tên pha (tối đa 200 ký tự)");
			if (p.instructions.trim().length > 5000)
				issue(["phases", i, "instructions"], "Hướng dẫn tối đa 5000 ký tự");
			if (!v.lines.some((l) => l.phase_key === p.key))
				issue(["phases", i, "name"], "Pha chưa có dòng thành phần nào");
		});
	}

	// Dòng
	if (v.lines.length === 0)
		issue(["lines"], "Công thức phải có ít nhất một dòng thành phần");
	if (v.lines.length > MAX_LINES)
		issue(["lines"], `Công thức tối đa ${MAX_LINES} dòng`);
	const allowed = componentItemTypes[v.production_type];
	v.lines.forEach((l, i) => {
		if (!l.component) issue(["lines", i, "component"], "Chọn hàng thành phần");
		else if (!allowed.includes(l.component.item_type))
			issue(
				["lines", i, "component"],
				"Loại sản xuất này không dùng loại hàng này làm thành phần",
			);
		else if (v.item && l.component.id === v.item.id)
			issue(["lines", i, "component"], "Thành phần trùng hàng ra");
		if (!isValidDecimal(l.qty, BOM_QTY_LIMIT))
			issue(["lines", i, "qty"], BOM_QTY_MESSAGE);
		if (l.scrap_pct.trim() && !pctOk(l.scrap_pct, 100, false))
			issue(["lines", i, "scrap_pct"], "Hao hụt từ 0 tới dưới 100%");
		if (l.notes.trim().length > 500)
			issue(["lines", i, "notes"], "Ghi chú dòng tối đa 500 ký tự");
	});
	if (
		v.production_type === "PACKAGING" &&
		v.lines.length > 0 &&
		!v.lines.some((l) => l.component?.item_type === "SEMI_FINISHED")
	)
		issue(
			["lines"],
			"Công thức chiết rót – đóng gói phải có ít nhất một dòng bán thành phẩm",
		);
});
