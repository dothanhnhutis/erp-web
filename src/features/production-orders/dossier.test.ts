import { describe, expect, it } from "vitest";
import type {
	DossierMaterial,
	DossierOrder,
	ProductionDossier,
} from "#/api/production-order-api";
import {
	coaTarget,
	incompleteCount,
	invoiceTarget,
	missingSummary,
	producedBatchId,
} from "./dossier";

const order = (id: string) => ({ id, batch_no: id }) as DossierOrder;

const material = (
	lotId: string,
	patch: Partial<DossierMaterial> = {},
): DossierMaterial =>
	({
		lot: { id: lotId, lot_code: lotId },
		vendor_lot: { id: `vl-${lotId}`, vendor_lot_code: "A1" },
		receipt: null,
		produced_by_order_id: null,
		coa: null,
		reevaluations: [],
		invoices: [],
		missing: [],
		...patch,
	}) as DossierMaterial;

const dossier = (batches: ProductionDossier["batches"]): ProductionDossier => ({
	order: order("tp"),
	batches,
	file_count: 0,
	total_bytes: 0,
	missing_count: 0,
});

describe("missingSummary", () => {
	it("mỗi lô chỉ đếm một lần dù dùng ở nhiều mẻ", () => {
		const shared = material("l1", { missing: ["COA", "INVOICE"] });
		const batches = [
			{ order: order("tp"), materials: [shared, material("l2")] },
			{
				order: order("btp"),
				materials: [shared, material("l3", { missing: ["INVOICE"] })],
			},
		];
		expect(missingSummary(batches)).toEqual({ lots: 2, coa: 1, invoice: 2 });
		expect(incompleteCount(batches[0])).toBe(1);
		expect(incompleteCount(batches[1])).toBe(2);
	});
});

describe("producedBatchId", () => {
	it("chỉ trỏ tới mẻ có trong hồ sơ", () => {
		const d = dossier([
			{ order: order("tp"), materials: [] },
			{ order: order("btp"), materials: [] },
		]);
		expect(
			producedBatchId(d, material("l1", { produced_by_order_id: "btp" })),
		).toBe("btp");
		expect(
			producedBatchId(d, material("l1", { produced_by_order_id: "khac" })),
		).toBeUndefined();
		expect(producedBatchId(d, material("l1"))).toBeUndefined();
	});
});

describe("nơi bổ sung giấy tờ", () => {
	it("COA: mở lô NCC, chưa có lô NCC thì mở lô trong kho", () => {
		expect(coaTarget(material("l1"))).toEqual({
			kind: "vendor-lot",
			id: "vl-l1",
		});
		expect(coaTarget(material("l1", { vendor_lot: null }))).toEqual({
			kind: "lot",
			id: "l1",
		});
	});

	it("hoá đơn: mở phiếu nhập, không có hoặc không xem được thì mở lô", () => {
		const received = material("l1", {
			receipt: { id: "gr", gr_number: "GR2611-0001" },
		});
		expect(invoiceTarget(received, true)).toEqual({
			kind: "goods-receipt",
			id: "gr",
		});
		expect(invoiceTarget(received, false)).toEqual({ kind: "lot", id: "l1" });
		expect(invoiceTarget(material("l1"), true)).toEqual({
			kind: "lot",
			id: "l1",
		});
	});
});
