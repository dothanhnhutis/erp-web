import type { ProductionOrderDetail } from "#/api/production-order-api";
import type { SalesOrderDetail } from "#/api/sales-order-api";
import type { IssueLineInput, StockIssueLine } from "#/api/stock-issue-api";
import { issueQtyOf } from "#/features/production-orders/material-picks";
import { soLineForItem } from "#/features/sales-orders/delivery";
import type { ScanPrefill } from "#/features/scan/prefill";
import {
	mergeScan,
	packagesQty,
	packedQty,
	positiveQty,
	type ScanRowBase,
	waitingFor,
} from "#/features/scan/rows/rows";
import type { ScanFeedback } from "#/features/scan/scanner-dialog";
import { QTY_LIMIT } from "#/features/stock-docs/constants";
import { fromBase, toBase } from "#/features/weighing/progress";
import { dec } from "#/lib/decimal";
import { isValidDecimal, normalizeDecimal } from "#/lib/master-data";
import { stillNeeded } from "./substitute";

export type RowUnit = { id: string; code: string; factor: string };

export type ScanRow = ScanRowBase & {
	unit?: RowUnit;
	material_id: string;
	sales_order_line_id: string;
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

const factorOf = (row: Pick<ScanRow, "unit">) => row.unit?.factor ?? "1";

export const rowQtyBase = (row: Pick<ScanRow, "qty" | "unit">) =>
	toBase(row.qty || "0", factorOf(row));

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
			.map(rowQtyBase),
	);
	return dec.positive(dec.sub(stillNeeded(material, ctx.lines), waiting));
}

export function autoQty(
	row: ScanRow,
	rows: readonly ScanRow[],
	ctx: ScanContext,
) {
	if (ctx.production && ctx.order) {
		const need = rowNeed(row, rows, ctx);
		if (need === undefined) return "";
		const cap =
			row.packages.length > 0
				? packagesQty(row)
				: (row.from ?? row.lot).qty_base;
		if (cap !== undefined && dec.lt(cap, need))
			return positiveQty(
				dec.trunc(fromBase(cap, factorOf(row)), QTY_LIMIT.scale),
			);
		return positiveQty(issueQtyOf(fromBase(need, factorOf(row))));
	}
	return packedQty(row, QTY_LIMIT.scale);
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

export function addScan(
	rows: readonly ScanRow[],
	scan: ScanPrefill,
	ctx: ScanContext,
	newId: () => string,
): { rows: ScanRow[]; feedback: ScanFeedback } {
	return mergeScan(
		rows,
		scan,
		{
			patch: (all, id, change) => patchRow(all, id, change, ctx),
			create: (base) => {
				const materials = materialsForItem(ctx.order, base.lot.item.id);
				const soLine =
					ctx.salesOrder &&
					soLineForItem(ctx.salesOrder.lines, base.lot.item.id, [
						...ctx.lines,
						...rows.map((r) => ({
							sales_order_line_id: r.sales_order_line_id,
							qty_base: rowQtyBase(r),
						})),
					]);
				const row: ScanRow = {
					...base,
					material_id: materials.length === 1 ? (materials[0]?.id ?? "") : "",
					sales_order_line_id: soLine?.id ?? "",
				};
				return { ...row, qty: autoQty(row, rows, ctx) };
			},
		},
		newId,
	);
}

export function rowMissing(row: ScanRow, ctx: ScanContext) {
	const missing = waitingFor([
		!row.from && "vị trí",
		!row.material_id &&
			materialsForItem(ctx.order, row.lot.item.id).length > 1 &&
			"dòng định mức",
		!row.qty && "số lượng",
	]);
	if (missing) return missing;
	if (!isValidDecimal(row.qty, QTY_LIMIT))
		return "Số lượng phải lớn hơn 0, tối đa 3 chữ số thập phân";
	return undefined;
}

export const rowInput = (row: ScanRow): IssueLineInput => ({
	item_id: row.lot.item.id,
	lot_id: row.lot.id,
	storage_bin_id: row.from?.bin.id,
	qty: normalizeDecimal(row.qty),
	uom_id: row.unit?.id,
	material_id: row.material_id || undefined,
	sales_order_line_id: row.sales_order_line_id || undefined,
});
