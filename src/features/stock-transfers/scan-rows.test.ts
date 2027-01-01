import { describe, expect, it } from "vitest";
import type { ScanPrefill } from "#/features/scan/prefill";
import { type ScanBin, setRowQty } from "#/features/scan/rows/rows";
import {
	addTransferScan,
	applyToBin,
	type TransferScanRow,
	transferRowInput,
	transferRowMissing,
} from "./scan-rows";

const place = (id: string, bin_type = "PRESERVATION") => ({
	id,
	code: id,
	name: id,
	bin_type,
	is_usable: true,
	zone: { id: "z", code: "Z" },
	location: { id: "k", code: "K" },
});

const target = (id: string, bin_type?: string) =>
	({ bin: place(id, bin_type), code: `K/Z/${id}` }) as ScanBin;

const box = (lot: string, code: string, qty: string, from = "b1") =>
	({
		lot: {
			id: lot,
			lot_code: lot,
			status: lot.startsWith("q") ? "QUARANTINE" : "RELEASED",
			item: { id: "a", code: "A", name: "Hàng A", base_uom_code: "kg" },
		},
		bins: [],
		from: { bin: place(from), qty_base: "100" },
		packageCode: code,
		qty,
	}) as unknown as ScanPrefill;

const scanAll = (
	scans: ScanPrefill[],
	start: readonly TransferScanRow[] = [],
) => {
	let n = start.length;
	return scans.reduce<TransferScanRow[]>(
		(rows, s) => addTransferScan(rows, s, () => `r${++n}`).rows,
		[...start],
	);
};

describe("quét phiếu chuyển kho", () => {
	it("gộp thùng cùng lô, cùng nơi lấy và điền sẵn số trên thùng", () => {
		const rows = scanAll([
			box("l1", "T1", "25"),
			box("l1", "T2", "20.5"),
			box("l1", "T3", "10", "b2"),
		]);
		expect(rows.map((r) => [r.from?.bin.id, r.qty])).toEqual([
			["b1", "45.5"],
			["b2", "10"],
		]);
		expect(transferRowMissing(rows[0] as TransferScanRow)).toBe(
			"Chờ nhập nơi đến",
		);
	});

	it("nơi đến điền cho mọi dòng còn trống, giữ dòng đã có", () => {
		const first = applyToBin(
			scanAll([box("l1", "T1", "25"), box("l2", "T2", "5")]),
			target("b8"),
		);
		expect(first.feedback).toMatchObject({ tone: "ok" });
		const rows = scanAll([box("l1", "T3", "25")], first.rows);
		expect(rows).toHaveLength(3);
		const second = applyToBin(rows, target("b9"));
		expect(second.rows.map((r) => r.to?.id)).toEqual(["b8", "b8", "b9"]);
		expect(second.rows.map(transferRowMissing)).toEqual([
			undefined,
			undefined,
			undefined,
		]);
		expect(transferRowInput(second.rows[2] as TransferScanRow)).toEqual({
			lot_id: "l1",
			from_bin_id: "b1",
			to_bin_id: "b9",
			qty: "25",
		});
	});

	it("cùng lô, cùng nơi lấy và nơi đến thì gộp lại một dòng", () => {
		const first = applyToBin(scanAll([box("l1", "T1", "25")]), target("b8"));
		const again = applyToBin(
			scanAll([box("l1", "T2", "5")], first.rows),
			target("b8"),
		);
		expect(again.rows.map((r) => [r.packages.length, r.qty])).toEqual([
			[2, "30"],
		]);
	});

	it("nơi đến không hợp thì báo ở đúng dòng", () => {
		const rows = scanAll([box("l1", "T1", "25"), box("q1", "T2", "5")]);
		const mixed = applyToBin(rows, target("b8"));
		expect(mixed.feedback.tone).toBe("warn");
		expect(mixed.rows.map((r) => r.to?.id)).toEqual(["b8", undefined]);
		expect(mixed.rows[1]?.problem).toContain("trạng thái QC");
		expect(applyToBin(rows, target("b1")).feedback.tone).toBe("error");
		expect(applyToBin([], target("b8")).feedback.tone).toBe("warn");
	});

	it("thùng đã quét không vào lần nữa, số vượt tồn bị chặn", () => {
		const { rows } = applyToBin(scanAll([box("l1", "T1", "25")]), target("b8"));
		expect(
			addTransferScan(rows, box("l1", "T1", "25"), () => "x").feedback.tone,
		).toBe("warn");
		const [row] = setRowQty(rows, "r1", "100.5");
		expect(transferRowMissing(row as TransferScanRow)).toContain("Vượt tồn");
	});
});
