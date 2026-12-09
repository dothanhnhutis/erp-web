import { describe, expect, it } from "vitest";
import type { PurchaseOrderDetail } from "#/api/purchase-order-api";
import type { Bin, Zone } from "#/api/warehouse-api";
import { pendingLinesByZone, receivingPlan } from "./receiving-plan";

const parent = (id: string, code: string) => ({
	id,
	code,
	name: code,
	is_active: true,
});

const zone = (
	id: string,
	code: string,
	zone_type: Zone["zone_type"],
	is_usable = true,
) => ({ id, code, name: code, zone_type, is_usable }) as Zone;

const bin = (
	id: string,
	zoneId: string,
	zoneCode: string,
	code: string,
	is_usable = true,
) =>
	({
		id,
		code,
		name: code,
		bin_type: "TEMPORARY",
		location: parent("k1", "KHO01"),
		zone: parent(zoneId, zoneCode),
		is_usable,
	}) as Bin;

const po = (
	po_number: string,
	lines: [
		string,
		PurchaseOrderDetail["lines"][number]["item"]["item_type"],
		string,
		string,
	][],
) =>
	({
		po_number,
		lines: lines.map(([code, item_type, ordered, received], i) => ({
			line_no: i + 1,
			item: { id: code, code, name: code, item_type },
			ordered_qty_base: ordered,
			received_qty: received,
		})),
	}) as unknown as PurchaseOrderDetail;

describe("pendingLinesByZone", () => {
	it("chỉ dòng còn phải nhận, gom theo loại khu", () => {
		const m = pendingLinesByZone([
			po("PO1", [
				["NL-GLY", "RAW_MATERIAL", "100", "40"],
				["BB-CHAI", "PACKAGING", "10", "10"],
			]),
			po("PO2", [["NL-NIA", "RAW_MATERIAL", "5", "0"]]),
		]);
		expect([...m.keys()]).toEqual(["RAW_MATERIAL"]);
		expect(
			m.get("RAW_MATERIAL")?.map((l) => `${l.poNumber}/${l.lineNo}`),
		).toEqual(["PO1/1", "PO2/1"]);
	});
});

describe("receivingPlan", () => {
	const pending = pendingLinesByZone([
		po("PO1", [
			["NL-GLY", "RAW_MATERIAL", "100", "0"],
			["BB-CHAI", "PACKAGING", "10", "0"],
			["DM-ETH", "SOLVENT", "10", "0"],
		]),
	]);

	it("vị trí mặc định = khu mã nhỏ nhất, vị trí mã nhỏ nhất (như BE)", () => {
		const plan = receivingPlan(
			pending,
			"KHO01",
			[
				zone("z-nl2", "NL2", "RAW_MATERIAL"),
				zone("z-nl", "NL", "RAW_MATERIAL"),
				zone("z-bb", "BB", "PACKAGING"),
				zone("z-dm", "DM", "SOLVENT"),
			],
			[
				bin("b3", "z-nl2", "NL2", "A-TT"),
				bin("b2", "z-nl", "NL", "B-TT"),
				bin("b1", "z-nl", "NL", "A-TT", false),
				bin("b4", "z-bb", "BB", "TT"),
			],
		);
		const raw = plan.find((n) => n.zoneType === "RAW_MATERIAL");
		expect(raw?.defaultBin?.id).toBe("b2");
		expect(raw?.problem).toBeNull();
		expect(plan.find((n) => n.zoneType === "PACKAGING")?.defaultBin?.id).toBe(
			"b4",
		);
		// Có khu nhưng chưa có vị trí tạm trữ
		expect(plan.find((n) => n.zoneType === "SOLVENT")?.problem).toMatch(
			/chưa có vị trí tạm trữ/,
		);
	});

	it("kho chưa có khu đúng loại (hoặc khu ngừng dùng) → cảnh báo", () => {
		const plan = receivingPlan(
			pending,
			"KHO02",
			[zone("z-bb", "BB", "PACKAGING", false)],
			[],
		);
		expect(plan.every((n) => n.problem)).toBe(true);
		expect(plan.find((n) => n.zoneType === "RAW_MATERIAL")?.problem).toBe(
			'Kho KHO02 chưa có khu vực "Nguyên liệu" đang dùng',
		);
	});
});
