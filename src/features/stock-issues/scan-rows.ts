import type { ProductionOrderDetail } from "#/api/production-order-api";
import type { SalesOrderDetail } from "#/api/sales-order-api";
import type { IssueLineInput, StockIssueLine } from "#/api/stock-issue-api";
import type {
	LotBinOption,
	LotOption,
} from "#/features/lots/components/lot-combobox";
import { issueQtyOf } from "#/features/production-orders/material-picks";
import { soLineForItem } from "#/features/sales-orders/delivery";
import type { ScanPrefill } from "#/features/scan/prefill";
import type { ScanFeedback } from "#/features/scan/scanner-dialog";
import { binPath } from "#/features/stock-docs/components/line-cells";
import { QTY_LIMIT } from "#/features/stock-docs/constants";
import { dec } from "#/lib/decimal";
import { formatNumber } from "#/lib/format";
import { isValidDecimal, normalizeDecimal } from "#/lib/master-data";
import { stillNeeded } from "./substitute";

export const MAX_SCAN_ROWS = 200;

export type ScanRow = {
	id: string;
	lot: LotOption;
	from: LotBinOption | null;
	packages: { code: string; qty_base: string }[];
	material_id: string;
	sales_order_line_id: string;
	qty: string;
	touched: boolean;
	problem?: string;
};

export type ScanContext = {
	production: boolean;
	order?: Pick<ProductionOrderDetail, "materials">;
	salesOrder?: Pick<SalesOrderDetail, "lines">;
	lines: readonly StockIssueLine[];
};

export const materialsForItem = (
	order: ScanContext["order"],
	itemId: string,
): ProductionOrderDetail["materials"] =>
	(order?.materials ?? []).filter(
		(m) => m.is_stock_tracked && m.item.id === itemId,
	);

export const packagesQty = (row: Pick<ScanRow, "packages">) =>
	dec.sum(row.packages.map((p) => p.qty_base));

export function rowNeed(
	row: ScanRow,
	rows: readonly ScanRow[],
	ctx: ScanContext,
) {
	const material = ctx.order?.materials.find((m) => m.id === row.material_id);
	if (!material) return undefined;
	const waiting = dec.sum(
		rows
			.filter((r) => r.id !== row.id && r.material_id === row.material_id)
			.map((r) => r.qty),
	);
	return dec.positive(dec.sub(stillNeeded(material, ctx.lines), waiting));
}

export function autoQty(
	row: ScanRow,
	rows: readonly ScanRow[],
	ctx: ScanContext,
) {
	const positive = (qty: string) => (dec.sign(qty) > 0 ? qty : "");
	const packed = packagesQty(row);
	if (ctx.production && ctx.order) {
		const need = rowNeed(row, rows, ctx);
		if (need === undefined) return "";
		const cap =
			row.packages.length > 0 ? packed : (row.from ?? row.lot).qty_base;
		if (cap !== undefined && dec.lt(cap, need))
			return positive(dec.trunc(cap, QTY_LIMIT.scale));
		return positive(issueQtyOf(need));
	}
	return positive(dec.trunc(packed, QTY_LIMIT.scale));
}

export function patchRow(
	rows: readonly ScanRow[],
	id: string,
	patch: Partial<ScanRow>,
	ctx: ScanContext,
): ScanRow[] {
	return rows.map((row) => {
		if (row.id !== id) return row;
		const next: ScanRow = { ...row, problem: undefined, ...patch };
		return next.touched ? next : { ...next, qty: autoQty(next, rows, ctx) };
	});
}

export const setRowQty = (
	rows: readonly ScanRow[],
	id: string,
	qty: string,
): ScanRow[] =>
	rows.map((row) =>
		row.id === id
			? { ...row, qty, touched: qty !== "", problem: undefined }
			: row,
	);

export function addScan(
	rows: readonly ScanRow[],
	scan: ScanPrefill,
	ctx: ScanContext,
	newId: () => string,
): { rows: ScanRow[]; feedback: ScanFeedback } {
	const { lot, from } = scan;
	const uom = lot.item.base_uom_code;
	const pkg = scan.packageCode
		? { code: scan.packageCode, qty_base: scan.qty ?? "0" }
		: undefined;
	const same = rows.filter((r) => r.lot.id === lot.id);
	const label = `${lot.item.name} · lô ${lot.lot_code}`;
	const seen = pkg
		? same.find((r) => r.packages.some((p) => p.code === pkg.code))
		: same.find((r) => !from || r.from?.bin.id === from.bin.id);
	const placeable = from && same.find((r) => !r.from);

	if (seen?.from || (seen && !from))
		return {
			rows: [...rows],
			feedback: {
				tone: "warn",
				text: pkg
					? `Thùng ${pkg.code} đã quét rồi, không thêm lần nữa`
					: `Lô ${lot.lot_code} đã có trong bảng, không thêm lần nữa`,
			},
		};

	const target = seen ?? (pkg ? undefined : placeable);
	if (target)
		return {
			rows: patchRow(rows, target.id, { from }, ctx),
			feedback: {
				tone: "ok",
				text: `${label}: lấy ở ${from ? binPath(from.bin) : ""}`,
			},
		};

	const joined =
		pkg && same.find((r) => !from || r.from?.bin.id === from.bin.id);
	if (pkg && joined) {
		const next = patchRow(
			rows,
			joined.id,
			{ packages: [...joined.packages, pkg] },
			ctx,
		);
		const row = next.find((r) => r.id === joined.id) ?? joined;
		return {
			rows: next,
			feedback: {
				tone: "ok",
				text: `${label}: ${row.packages.length} thùng, ${formatNumber(packagesQty(row))} ${uom}`,
			},
		};
	}

	if (rows.length >= MAX_SCAN_ROWS)
		return {
			rows: [...rows],
			feedback: {
				tone: "error",
				title: "Bảng đã đầy",
				text: `Đã có ${MAX_SCAN_ROWS} dòng chờ. Lưu các dòng đã quét rồi quét tiếp.`,
			},
		};

	const materials = materialsForItem(ctx.order, lot.item.id);
	const soLine =
		ctx.salesOrder &&
		soLineForItem(ctx.salesOrder.lines, lot.item.id, [
			...ctx.lines,
			...rows.map((r) => ({
				sales_order_line_id: r.sales_order_line_id,
				qty_base: r.qty,
			})),
		]);
	const row: ScanRow = {
		id: newId(),
		lot,
		from,
		packages: pkg ? [pkg] : [],
		material_id: materials.length === 1 ? (materials[0]?.id ?? "") : "",
		sales_order_line_id: soLine?.id ?? "",
		qty: "",
		touched: false,
	};
	return {
		rows: [...rows, { ...row, qty: autoQty(row, rows, ctx) }],
		feedback: {
			tone: "ok",
			text: `${label}: đã thêm dòng${pkg ? ` (thùng ${pkg.code})` : ""}`,
		},
	};
}

export function rowMissing(row: ScanRow, ctx: ScanContext) {
	const missing = [
		!row.from && "vị trí",
		!row.material_id &&
			materialsForItem(ctx.order, row.lot.item.id).length > 1 &&
			"dòng định mức",
		!row.qty && "số lượng",
	].filter((x): x is string => !!x);
	if (missing.length > 0) return `Chờ nhập ${missing.join(", ")}`;
	if (!isValidDecimal(row.qty, QTY_LIMIT))
		return "Số lượng phải lớn hơn 0, tối đa 3 chữ số thập phân";
	return undefined;
}

export const rowInput = (row: ScanRow): IssueLineInput => ({
	item_id: row.lot.item.id,
	lot_id: row.lot.id,
	storage_bin_id: row.from?.bin.id,
	qty: normalizeDecimal(row.qty),
	material_id: row.material_id || undefined,
	sales_order_line_id: row.sales_order_line_id || undefined,
});

export const lineProblem = (message: string) => {
	const text = message.replace(/^Dòng \d+: /, "");
	return text.charAt(0).toUpperCase() + text.slice(1);
};

export function parseScanRows(raw: string | null): ScanRow[] {
	if (!raw) return [];
	try {
		const parsed: unknown = JSON.parse(raw);
		if (!Array.isArray(parsed)) return [];
		return parsed.filter(
			(r): r is ScanRow =>
				typeof r?.id === "string" &&
				typeof r.qty === "string" &&
				typeof r.lot?.id === "string" &&
				typeof r.lot.item?.id === "string" &&
				Array.isArray(r.packages),
		);
	} catch {
		return [];
	}
}
