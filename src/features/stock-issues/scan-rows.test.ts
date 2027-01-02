import { describe, expect, it } from "vitest";
import type { StockIssueLine } from "#/api/stock-issue-api";
import type { ScanPrefill } from "#/features/scan/prefill";
import {
	lineProblem,
	parseScanRows,
	setRowQty,
} from "#/features/scan/rows/rows";
import {
	addScan,
	patchRow,
	rowInput,
	rowMissing,
	type ScanContext,
	type ScanRow,
} from "./scan-rows";

const bin = (id: string, qty_base = "100") =>
	({
		bin: {
			id,
			code: id,
			zone: { code: "Z" },
			location: { id: "k", code: "K" },
		},
		qty_base,
	}) as ScanPrefill["from"];

const scan = (
	lot: string,
	options: {
		item?: string;
		pkg?: [string, string];
		from?: ScanPrefill["from"];
		stock?: string;
	} = {},
) =>
	({
		code: lot,
		kind: options.pkg ? "PACKAGE" : "LOT",
		lot: {
			id: lot,
			lot_code: lot,
			qty_base: options.stock ?? "100",
			item: {
				id: options.item ?? "a",
				code: "A",
				name: "Hàng A",
				base_uom_code: "kg",
			},
		},
		bins: [],
		from: options.from === undefined ? bin("b1") : options.from,
		packageCode: options.pkg?.[0],
		qty: options.pkg?.[1],
	}) as unknown as ScanPrefill;

const material = (id: string, item: string, remaining: string) => ({
	id,
	line_no: 1,
	is_stock_tracked: true,
	item: { id: item },
	remaining_qty_base: remaining,
});

const other: ScanContext = { production: false, lines: [] };
const production = (
	materials: ReturnType<typeof material>[],
	lines: Partial<StockIssueLine>[] = [],
) =>
	({ production: true, order: { materials }, lines }) as unknown as ScanContext;

function run(ctx: ScanContext, ...scans: ScanPrefill[]) {
	let rows: ScanRow[] = [];
	const tones: string[] = [];
	let n = 0;
	for (const s of scans) {
		const added = addScan(rows, s, ctx, () => `r${++n}`);
		rows = added.rows;
		tones.push(added.feedback.tone);
	}
	return { rows, tones };
}

describe("addScan", () => {
	it("mỗi lô một dòng, nhãn lô để trống số lượng", () => {
		const { rows } = run(other, scan("L1"), scan("L2"));
		expect(rows.map((r) => [r.lot.id, r.qty])).toEqual([
			["L1", ""],
			["L2", ""],
		]);
	});

	it("nhiều thùng cùng lô, cùng vị trí thì gộp và cộng số thùng", () => {
		const { rows } = run(
			other,
			scan("L1", { pkg: ["T1", "25"] }),
			scan("L1", { pkg: ["T2", "24.5"] }),
		);
		expect(rows).toHaveLength(1);
		expect(rows[0]?.packages).toHaveLength(2);
		expect(rows[0]?.qty).toBe("49.5");
	});

	it("quét lại thùng hoặc lô đã có thì chỉ báo", () => {
		const { rows, tones } = run(
			other,
			scan("L1", { pkg: ["T1", "25"] }),
			scan("L1", { pkg: ["T1", "25"] }),
			scan("L1"),
			scan("L1", { from: null }),
		);
		expect(tones).toEqual(["ok", "warn", "warn", "warn"]);
		expect(rows[0]?.qty).toBe("25");
	});

	it("cùng lô ở vị trí khác là dòng khác", () => {
		const { rows } = run(other, scan("L1"), scan("L1", { from: bin("b2") }));
		expect(rows.map((r) => r.from?.bin.id)).toEqual(["b1", "b2"]);
	});

	it("dòng chưa có vị trí thì quét vị trí rồi quét lại lô để điền", () => {
		const { rows, tones } = run(
			other,
			scan("L1", { from: null }),
			scan("L1", { from: bin("b2") }),
		);
		expect(tones).toEqual(["ok", "ok"]);
		expect(rows).toHaveLength(1);
		expect(rows[0]?.from?.bin.id).toBe("b2");
	});

	it("số đã gõ tay không bị thùng quét sau ghi đè", () => {
		const first = run(other, scan("L1", { pkg: ["T1", "25"] })).rows;
		const typed = setRowQty(first, "r1", "7");
		const next = addScan(
			typed,
			scan("L1", { pkg: ["T2", "25"] }),
			other,
			() => "x",
		).rows;
		expect(next[0]?.qty).toBe("7");
		expect(next[0]?.packages).toHaveLength(2);
	});
});

describe("số lượng theo định mức", () => {
	it("điền số còn thiếu, trừ dòng đã có trong phiếu", () => {
		const ctx = production(
			[material("m1", "a", "12.5")],
			[{ material_id: "m1", qty_base: "2.5" }],
		);
		expect(run(ctx, scan("L1")).rows[0]).toMatchObject({
			material_id: "m1",
			qty: "10",
		});
	});

	it("không vượt tồn của lô, lô sau lấy phần còn lại", () => {
		const ctx = production([material("m1", "a", "12.5")]);
		const { rows } = run(
			ctx,
			scan("L1", { from: bin("b1", "8") }),
			scan("L2"),
			scan("L3"),
		);
		expect(rows.map((r) => r.qty)).toEqual(["8", "4.5", ""]);
	});

	it("không vượt số trong thùng", () => {
		const ctx = production([material("m1", "a", "40")]);
		const { rows } = run(
			ctx,
			scan("L1", { pkg: ["T1", "25"] }),
			scan("L1", { pkg: ["T2", "25"] }),
		);
		expect(rows[0]?.qty).toBe("40");
		expect(run(ctx, scan("L1", { pkg: ["T1", "25"] })).rows[0]?.qty).toBe("25");
	});

	it("hàng có hai dòng định mức thì chờ chọn rồi mới điền", () => {
		const ctx = production([
			material("m1", "a", "3"),
			material("m2", "a", "5"),
		]);
		const { rows } = run(ctx, scan("L1"));
		const [row] = rows;
		if (!row) throw new Error("thiếu dòng");
		expect(rowMissing(row, ctx)).toBe("Chờ nhập dòng định mức, số lượng");
		const [chosen] = patchRow(rows, "r1", { material_id: "m2" }, ctx);
		if (!chosen) throw new Error("thiếu dòng");
		expect(chosen.qty).toBe("5");
		expect(rowMissing(chosen, ctx)).toBeUndefined();
	});
});

describe("lưu dòng", () => {
	it("thiếu vị trí hoặc số không hợp lệ thì chưa lưu", () => {
		const [row] = run(other, scan("L1", { from: null })).rows;
		if (!row) throw new Error("thiếu dòng");
		expect(rowMissing(row, other)).toBe("Chờ nhập vị trí, số lượng");
		expect(rowMissing({ ...row, from: bin("b1"), qty: "0" }, other)).toContain(
			"lớn hơn 0",
		);
	});

	it("gửi đúng lô, vị trí, số lượng", () => {
		const [row] = run(other, scan("L1", { pkg: ["T1", "25"] })).rows;
		if (!row) throw new Error("thiếu dòng");
		expect(rowInput(row)).toEqual({
			item_id: "a",
			lot_id: "L1",
			storage_bin_id: "b1",
			qty: "25",
			material_id: undefined,
			sales_order_line_id: undefined,
		});
	});

	it("bỏ số dòng của máy chủ khỏi lý do lỗi", () => {
		expect(lineProblem("Dòng 7: lô đã hết hạn")).toBe("Lô đã hết hạn");
	});

	it("dữ liệu lưu trên máy bị hỏng thì bỏ qua", () => {
		expect(parseScanRows("{")).toEqual([]);
		expect(parseScanRows('[{"id":1},null]')).toEqual([]);
		const { rows } = run(other, scan("L1"));
		expect(parseScanRows(JSON.stringify(rows))).toHaveLength(1);
	});
});

describe("đơn vị của dòng quét cho sản xuất", () => {
	const gram = { id: "g", code: "G", factor: "0.001" };
	const ctx = production([material("m1", "a", "0.25")]);

	it("đổi sang gam thì số gợi ý tính lại theo gam", () => {
		const { rows } = run(ctx, scan("L1"));
		const next = patchRow(rows, "r1", { unit: gram }, ctx);
		expect(next[0]?.qty).toBe("250");
		expect(rowInput(next[0] as ScanRow)).toMatchObject({
			qty: "250",
			uom_id: "g",
		});
	});

	it("dòng khác đang chờ theo gam vẫn trừ đúng phần còn cần", () => {
		const first = patchRow(
			run(ctx, scan("L1")).rows,
			"r1",
			{ unit: gram, qty: "100", touched: true },
			ctx,
		);
		const added = addScan(first, scan("L2"), ctx, () => "r2");
		expect(added.rows[1]?.qty).toBe("0.15");
	});
});
