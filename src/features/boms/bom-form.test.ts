import { FormApi } from "@tanstack/react-form";
import { describe, expect, it } from "vitest";
import type { BomDetail } from "#/api/bom-api";
import type { ItemOption } from "#/features/items/components/item-combobox";
import {
	bomFormSchema,
	contentOf,
	headerPatch,
	nextPhaseCode,
	toContentInput,
	toFormValues,
} from "./bom-form";
import { percentToRate, rateToPercent } from "./constants";

const item = (id: string, item_type: ItemOption["item_type"]) =>
	({ id, code: id, name: id, item_type }) as ItemOption;

const bom = {
	production_type: "COMPOUNDING",
	item: item("BTP", "SEMI_FINISHED"),
	output_qty: "100",
	uom_id: "kg",
	uom_code: "KG",
	yield_rate: "0.95",
	effective_from: "2026-12-01",
	effective_to: null,
	notes: null,
	phases: [{ code: "A" }, { code: "B" }],
	process_doc: {
		type: "doc",
		content: [
			{ type: "paragraph", content: [{ type: "text", text: "Khuấy" }] },
		],
	},
	lines: [
		{
			phase_code: "A",
			component: item("ETH", "SOLVENT"),
			uom_id: "kg",
			uom_code: "KG",
			qty: "50",
			scrap_rate: "0.02",
			notes: null,
		},
		{
			phase_code: "B",
			component: item("GLY", "RAW_MATERIAL"),
			uom_id: "kg",
			uom_code: "KG",
			qty: "25.5",
			scrap_rate: "0",
			notes: "ghi chú",
		},
	],
} as unknown as BomDetail;

describe("tỉ lệ ↔ %", () => {
	it("đổi chính xác", () => {
		expect(rateToPercent("0.02")).toBe("2");
		expect(rateToPercent("0.0125")).toBe("1.25");
		expect(rateToPercent("0")).toBe("");
		expect(rateToPercent(null)).toBe("");
		expect(percentToRate("2")).toBe("0.02");
		expect(percentToRate("1,25")).toBe("0.0125");
		expect(percentToRate("")).toBe("0");
		expect(percentToRate("95")).toBe("0.95");
	});
});

describe("bom-form", () => {
	it("đi vòng BE → form → BE giữ nguyên nội dung", () => {
		expect(contentOf(bom)).toEqual({
			phases: [{ code: "A" }, { code: "B" }],
			process_doc: bom.process_doc,
			lines: [
				{
					phase_code: "A",
					component_item_id: "ETH",
					uom_id: "kg",
					qty: "50",
					scrap_rate: "0.02",
					notes: null,
				},
				{
					phase_code: "B",
					component_item_id: "GLY",
					uom_id: "kg",
					qty: "25.5",
					scrap_rate: "0",
					notes: "ghi chú",
				},
			],
		});
	});

	it("đổi thứ tự pha → dòng gửi theo thứ tự pha mới", () => {
		const v = toFormValues(bom);
		v.phases.reverse();
		const content = toContentInput(v);
		expect(content.phases.map((p) => p.code)).toEqual(["B", "A"]);
		expect(content.lines.map((l) => l.phase_code)).toEqual(["B", "A"]);
	});

	it("đổi thứ tự dòng trong pha → gửi theo thứ tự mới", () => {
		const v = toFormValues({
			...bom,
			lines: [bom.lines[0], { ...bom.lines[0], qty: "7" }, bom.lines[1]],
		} as BomDetail);
		[v.lines[0], v.lines[1]] = [v.lines[1], v.lines[0]];
		expect(toContentInput(v).lines.map((l) => l.qty)).toEqual([
			"7",
			"50",
			"25.5",
		]);
	});

	it("đổi mã pha vẫn giữ dòng của pha", () => {
		const v = toFormValues(bom);
		v.phases[0].code = "OIL";
		expect(toContentInput(v).lines[0].phase_code).toBe("OIL");
	});

	it("headerPatch chỉ gửi trường đổi", () => {
		const v = toFormValues(bom);
		expect(headerPatch(v, bom)).toEqual({});
		v.output_qty = "100.000";
		expect(headerPatch(v, bom)).toEqual({});
		v.yield_pct = "90";
		v.notes = "  mới ";
		v.effective_to = "2027-01-01";
		expect(headerPatch(v, bom)).toEqual({
			yield_rate: "0.9",
			notes: "mới",
			effective_to: "2027-01-01",
		});
	});

	it("nextPhaseCode bỏ qua mã đã dùng", () => {
		const v = toFormValues(bom);
		expect(nextPhaseCode(v.phases)).toBe("C");
	});
});

describe("bomFormSchema", () => {
	const issues = (v: ReturnType<typeof toFormValues>) => {
		const r = bomFormSchema.safeParse(v);
		return r.success ? [] : r.error.issues.map((i) => i.path.join("."));
	};

	it("công thức hợp lệ", () => {
		expect(issues(toFormValues(bom))).toEqual([]);
	});

	it("báo lỗi đúng ô", () => {
		const v = toFormValues(bom);
		v.yield_pct = "120";
		v.phases[1].code = "A";
		v.lines[0].qty = "1.2345";
		v.lines[1].scrap_pct = "100";
		v.lines[1].component = v.item;
		expect(issues(v)).toEqual([
			"yield_pct",
			"phases.1.code",
			"lines.0.qty",
			"lines.1.component",
			"lines.1.scrap_pct",
		]);
	});

	it("chiết rót cần ít nhất một dòng bán thành phẩm", () => {
		const v = toFormValues(bom);
		v.production_type = "PACKAGING";
		v.item = item("TP", "FINISHED_GOOD");
		v.phases = [];
		v.lines = [{ ...v.lines[0], component: item("CHAI", "PACKAGING") }];
		expect(issues(v)).toContain("lines");
	});
});

describe("lưu công thức lỗi giữa chừng", () => {
	it("header đã lưu, dòng chưa lưu: giữ dòng đang sửa, lần sau chỉ gửi dòng", () => {
		const form = new FormApi({ defaultValues: toFormValues(bom) });
		form.mount();
		form.setFieldValue("output_qty", "200");
		form.setFieldValue("lines[0].qty", "60");

		const saved = { ...bom, output_qty: "200" } as BomDetail;
		form.update({ defaultValues: toFormValues(saved) });

		const { values } = form.state;
		expect(values.lines[0].qty).toBe("60");
		expect(headerPatch(values, saved)).toEqual({});
		expect(toContentInput(values)).not.toEqual(contentOf(saved));
	});
});
