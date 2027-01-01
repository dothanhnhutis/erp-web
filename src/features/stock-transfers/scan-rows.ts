import type { TransferLineInput } from "#/api/stock-transfer-api";
import type { ScanPrefill } from "#/features/scan/prefill";
import {
	mergeScan,
	packedQty,
	type ScanBin,
	type ScanRowBase,
	waitingFor,
} from "#/features/scan/rows/rows";
import type { ScanFeedback } from "#/features/scan/scanner-dialog";
import { QTY_LIMIT, QTY_MESSAGE } from "#/features/stock-docs/constants";
import type { BinOption } from "#/features/warehouse/components/warehouse-comboboxes";
import { dec } from "#/lib/decimal";
import { formatNumber } from "#/lib/format";
import { isValidDecimal, normalizeDecimal } from "#/lib/master-data";
import { toBinProblem } from "./to-bin";

export type TransferScanRow = ScanRowBase & { to: BinOption | null };

const withQty = (row: TransferScanRow): TransferScanRow =>
	row.touched ? row : { ...row, qty: packedQty(row, QTY_LIMIT.scale) };

export const patchTransferRow = (
	rows: readonly TransferScanRow[],
	id: string,
	change: Partial<TransferScanRow>,
): TransferScanRow[] =>
	rows.map((row) =>
		row.id === id ? withQty({ ...row, problem: undefined, ...change }) : row,
	);

export const addTransferScan = (
	rows: readonly TransferScanRow[],
	scan: ScanPrefill,
	newId: () => string,
) =>
	mergeScan(
		rows,
		scan,
		{
			patch: patchTransferRow,
			create: (base) => withQty({ ...base, to: null }),
			canJoin: (row) => !row.to,
		},
		newId,
	);

const joinable = (a: TransferScanRow, b: TransferScanRow) =>
	a.lot.id === b.lot.id &&
	!!a.from &&
	a.from.bin.id === b.from?.bin.id &&
	a.to?.id === b.to?.id &&
	!a.touched &&
	!b.touched &&
	a.packages.length > 0 &&
	b.packages.length > 0;

export function applyToBin(
	rows: readonly TransferScanRow[],
	to: ScanBin,
): { rows: TransferScanRow[]; feedback: ScanFeedback } {
	const waiting = rows.filter((r) => !r.to);
	if (waiting.length === 0)
		return {
			rows: [...rows],
			feedback: {
				tone: "warn",
				text: "Chưa có dòng nào chờ nơi đến. Quét nhãn thùng / lô trước, rồi quét nơi đến.",
			},
		};
	const problems = new Map(
		waiting.flatMap((r) => {
			const problem = toBinProblem(r.lot, r.from, to.bin);
			return problem ? [[r.id, problem] as const] : [];
		}),
	);
	const next: TransferScanRow[] = [];
	for (const row of rows) {
		if (row.to) {
			next.push(row);
			continue;
		}
		const problem = problems.get(row.id);
		if (problem) {
			next.push({ ...row, problem: `${to.code}: ${problem}` });
			continue;
		}
		const filled = { ...row, to: to.bin, problem: undefined };
		const at = next.findIndex((r) => joinable(r, filled));
		const twin = next[at];
		if (twin)
			next[at] = withQty({
				...twin,
				problem: undefined,
				packages: [...twin.packages, ...filled.packages],
			});
		else next.push(filled);
	}
	const filled = waiting.length - problems.size;
	const [reason] = problems.values();
	if (filled === 0)
		return {
			rows: next,
			feedback: {
				tone: "error",
				title: "Nơi đến không dùng được",
				text: `${to.code}: ${reason}`,
			},
		};
	return {
		rows: next,
		feedback: {
			tone: problems.size > 0 ? "warn" : "ok",
			text:
				problems.size > 0
					? `Nơi đến ${to.code}: đã điền ${filled} dòng, còn ${problems.size} dòng không hợp (${reason})`
					: `Nơi đến ${to.code}: đã điền ${filled} dòng`,
		},
	};
}

export function transferRowMissing(row: TransferScanRow) {
	const missing = waitingFor([
		!row.from && "nơi lấy",
		!row.to && "nơi đến",
		!row.qty && "số lượng",
	]);
	if (missing) return missing;
	if (!isValidDecimal(row.qty, QTY_LIMIT)) return QTY_MESSAGE;
	if (row.from?.qty_base !== undefined && dec.gt(row.qty, row.from.qty_base))
		return `Vượt tồn ở nơi lấy (${formatNumber(row.from.qty_base)})`;
	return (row.to && toBinProblem(row.lot, row.from, row.to)) ?? undefined;
}

export const transferRowInput = (row: TransferScanRow): TransferLineInput => ({
	lot_id: row.lot.id,
	from_bin_id: row.from?.bin.id ?? "",
	to_bin_id: row.to?.id ?? "",
	qty: normalizeDecimal(row.qty),
});
