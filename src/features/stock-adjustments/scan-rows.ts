import type { AdjustmentLineInput } from "#/api/stock-adjustment-api";
import type { ScanPrefill } from "#/features/scan/prefill";
import {
	mergeScan,
	type ScanBin,
	type ScanRowBase,
	waitingFor,
} from "#/features/scan/rows/rows";
import {
	type AdjustmentDirection,
	BASE_QTY_LIMIT,
	BASE_QTY_MESSAGE,
} from "#/features/stock-docs/constants";
import { dec } from "#/lib/decimal";
import { formatNumber } from "#/lib/format";
import { isValidDecimal, normalizeDecimal } from "#/lib/master-data";

export type AdjustmentScanRow = ScanRowBase & {
	direction: AdjustmentDirection | "";
};

export const directionOf = (
	row: AdjustmentScanRow,
	directions: readonly AdjustmentDirection[],
): AdjustmentDirection | undefined =>
	directions.length === 1 ? directions[0] : row.direction || undefined;

export const patchAdjustmentRow = (
	rows: readonly AdjustmentScanRow[],
	id: string,
	change: Partial<AdjustmentScanRow>,
): AdjustmentScanRow[] =>
	rows.map((row) =>
		row.id === id ? { ...row, problem: undefined, ...change } : row,
	);

export const placeInScanBin = (
	scan: ScanPrefill,
	bin: ScanBin | undefined,
	directions: readonly AdjustmentDirection[],
): ScanPrefill =>
	bin && scan.from?.bin.id !== bin.bin.id && directions.includes("increase")
		? { ...scan, from: { bin: bin.bin } }
		: scan;

export const addAdjustmentScan = (
	rows: readonly AdjustmentScanRow[],
	scan: ScanPrefill,
	newId: () => string,
) =>
	mergeScan(
		rows,
		scan,
		{
			patch: patchAdjustmentRow,
			create: (base) => ({ ...base, direction: "" as const }),
		},
		newId,
	);

export function adjustmentRowMissing(
	row: AdjustmentScanRow,
	directions: readonly AdjustmentDirection[],
) {
	const direction = directionOf(row, directions);
	const empty =
		direction === "decrease" && !!row.from && row.from.qty_base === undefined;
	const missing = waitingFor([
		!direction && "tăng hay giảm",
		(!row.from || empty) && (empty ? "vị trí đang có hàng" : "vị trí"),
		!row.qty &&
			(direction === "increase"
				? "lượng tăng"
				: direction === "decrease"
					? "lượng giảm"
					: "số lượng"),
	]);
	if (missing) return missing;
	if (!isValidDecimal(row.qty, BASE_QTY_LIMIT)) return BASE_QTY_MESSAGE;
	if (
		direction === "decrease" &&
		row.from?.qty_base !== undefined &&
		dec.gt(row.qty, row.from.qty_base)
	)
		return `Vượt tồn hiện có (${formatNumber(row.from.qty_base)})`;
	return undefined;
}

export const adjustmentRowInput = (
	row: AdjustmentScanRow,
	directions: readonly AdjustmentDirection[],
): AdjustmentLineInput => {
	const qty = normalizeDecimal(row.qty);
	return {
		lot_id: row.lot.id,
		storage_bin_id: row.from?.bin.id ?? "",
		qty_delta_base:
			directionOf(row, directions) === "decrease" ? `-${qty}` : qty,
	};
};
