import { describe, expect, it } from "vitest";
import type { PlanMaterial } from "#/api/production-plan-api";
import {
	emptyLine,
	planFormErrors,
	planFormValue,
	toPlanInput,
} from "./plan-form";
import { amountFor, initialDraft, pricePerUnit, toBase, toUnit } from "./units";

const material = (over: Partial<PlanMaterial> = {}): PlanMaterial => ({
	item: {
		id: "i1",
		code: "GLY",
		name: "Glycerin",
		item_type: "RAW_MATERIAL",
		base_uom_code: "G",
		is_active: true,
	},
	is_semi_finished: false,
	action: "BUY",
	bom: null,
	level: 1,
	unit: { code: "KG", name: "Kilogram", base_per_unit: "1000" },
	required: "28800",
	available: "10000",
	quarantine: "0",
	incoming: "3000",
	min_stock: "5000",
	shortage: "15800",
	suggested: "20800",
	ordered: "0",
	remaining: "20800",
	estimated_vnd: null,
	estimated_vnd_with_vat: null,
	last_purchase: {
		vendor: null,
		received_at: "2026-12-01T00:00:00.000Z",
		price_base_vnd: "52",
		price_base_vnd_with_vat: "56.16",
		vat_rate_pct: "8",
	},
	suggested_vendor: { id: "v1", code: "V1", name: "NCC 1", is_active: true },
	vendors: [{ id: "v1", code: "V1", name: "NCC 1", is_active: true }],
	...over,
});

describe("quy đổi theo đơn vị giá", () => {
	it("đổi gam sang kg và ngược lại", () => {
		const m = material();
		expect(toUnit(m, "20800")).toBe("20.8");
		expect(toBase(m, "20.8")).toBe("20800");
	});

	it("giữ nguyên khi không có đơn vị giá", () => {
		const m = material({ unit: null });
		expect(toUnit(m, "950")).toBe("950");
		expect(toBase(m, "950")).toBe("950");
	});

	it("tính giá theo kg và thành tiền có hoặc không VAT", () => {
		const m = material();
		expect(pricePerUnit(m, false)).toBe("52000");
		expect(pricePerUnit(m, true)).toBe("56160");
		expect(amountFor(m, "20800", false)).toBe("1081600");
		expect(amountFor(m, "20800", true)).toBe("1168128");
		expect(amountFor(material({ last_purchase: null }), "1", true)).toBeNull();
	});

	it("chọn sẵn hàng còn phải đặt và có nhà cung cấp", () => {
		expect(initialDraft(material())).toEqual({
			selected: true,
			vendorId: "v1",
			qty: "20.8",
		});
		expect(
			initialDraft(material({ remaining: "0", suggested_vendor: null })),
		).toEqual({ selected: false, vendorId: "v1", qty: "" });
		expect(
			initialDraft(material({ suggested_vendor: null, vendors: [] })).selected,
		).toBe(false);
	});
});

describe("form kế hoạch", () => {
	it("báo lỗi từng dòng", () => {
		const value = planFormValue(undefined, "2027-01-05");
		expect(planFormErrors(value)).toEqual([
			"Dòng 1: chọn hàng cần sản xuất",
			"Dòng 1: Số lượng phải lớn hơn 0, tối đa 12 chữ số phần nguyên và 3 chữ số thập phân",
		]);
		expect(planFormErrors({ ...value, lines: [] })).toEqual([
			"Kế hoạch phải có ít nhất một dòng sản phẩm",
		]);
	});

	it("chuyển thành dữ liệu gửi lên", () => {
		const line = {
			...emptyLine("2027-01-05"),
			item: {
				id: "fg",
				code: "FG",
				name: "FG",
				item_type: "FINISHED_GOOD" as const,
				is_active: true,
			},
			bom: {
				id: "b1",
				version: 2,
				effective_from: "2027-01-01",
				effective_to: null,
			},
			qty: "1000.5",
			notes: "  ",
		};
		const value = {
			...planFormValue(undefined, "2027-01-05"),
			title: "  Tháng 1 ",
			lines: [line],
		};
		expect(planFormErrors(value)).toEqual([]);
		expect(toPlanInput(value, 3)).toEqual({
			revision: 3,
			title: "Tháng 1",
			include_incoming: true,
			include_min_stock: true,
			notes: null,
			lines: [
				{
					bom_id: "b1",
					qty: "1000.5",
					uom_id: null,
					planned_date: "2027-01-05",
					notes: null,
				},
			],
		});
	});
});
