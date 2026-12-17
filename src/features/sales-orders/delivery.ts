import type {
	SalesOrderDetail,
	SalesOrderLine,
	SoAvailability,
} from "#/api/sales-order-api";
import type { PickSuggestion } from "#/api/stock-api";
import type { IssueLineInput } from "#/api/stock-issue-api";
import { QTY_LIMIT } from "#/features/stock-docs/constants";
import { dec } from "#/lib/decimal";
import { formatNumber } from "#/lib/format";
import { isValidDecimal, normalizeDecimal } from "#/lib/master-data";

const QTY_SCALE = QTY_LIMIT.scale;

type IssuedLine = { sales_order_line_id: string | null; qty_base: string };

export type DeliveryDraft = { checked?: boolean; qty?: string };
export type DeliveryDrafts = Record<string, DeliveryDraft>;

export type DeliveryUnit = {
	uom_id: string | undefined;
	uom_code: string;
	factor: string;
};

export type DeliveryRow = DeliveryUnit & {
	line: SalesOrderLine;
	remaining_qty_base: string;
	checked: boolean;
	qty: string;
	problem?: string;
};

export type DeliveryRequest = { line: SalesOrderLine; input: IssueLineInput };

export function remainingToDeliver(
	line: Pick<SalesOrderLine, "id" | "remaining_qty_base">,
	issued: readonly IssuedLine[] = [],
) {
	const drafted = dec.sum(
		issued
			.filter((l) => l.sales_order_line_id === line.id)
			.map((l) => l.qty_base),
	);
	return dec.positive(dec.sub(line.remaining_qty_base, drafted));
}

export function soLineForItem(
	lines: readonly SalesOrderLine[],
	itemId: string,
	issued: readonly IssuedLine[] = [],
) {
	const matches = lines.filter((l) => l.item.id === itemId);
	return (
		matches.find((l) => !dec.isZero(remainingToDeliver(l, issued))) ??
		matches[0]
	);
}

export function deliveryUnit(
	line: Pick<
		SalesOrderLine,
		"uom_id" | "uom_code" | "conversion_factor" | "item"
	>,
	qtyBase: string,
): DeliveryUnit & { qty: string } {
	const factor = line.conversion_factor;
	const qty = dec.trunc(dec.div(qtyBase, factor), QTY_SCALE);
	if (dec.cmp(dec.mul(qty, factor), qtyBase) === 0)
		return { uom_id: line.uom_id, uom_code: line.uom_code, factor, qty };
	return {
		uom_id: undefined,
		uom_code: line.item.base_uom_code,
		factor: "1",
		qty: dec.trunc(qtyBase, QTY_SCALE),
	};
}

function rowProblem(row: Omit<DeliveryRow, "problem">) {
	if (!row.checked) return undefined;
	if (!isValidDecimal(row.qty, QTY_LIMIT))
		return `Nhập số lớn hơn 0, tối đa ${QTY_SCALE} chữ số thập phân`;
	if (dec.gt(dec.mul(row.qty, row.factor), row.remaining_qty_base))
		return `Vượt số còn phải giao (${formatNumber(row.remaining_qty_base)} ${row.line.item.base_uom_code})`;
	return undefined;
}

export function deliveryRows(
	lines: readonly SalesOrderLine[],
	drafts: DeliveryDrafts = {},
	issued: readonly IssuedLine[] = [],
): DeliveryRow[] {
	return lines.flatMap((line) => {
		const remaining = remainingToDeliver(line, issued);
		if (dec.isZero(remaining)) return [];
		const { qty, ...unit } = deliveryUnit(line, remaining);
		if (dec.isZero(qty)) return [];
		const draft = drafts[line.id];
		const row = {
			...unit,
			line,
			remaining_qty_base: remaining,
			checked: draft?.checked ?? true,
			qty: draft?.qty ?? qty,
		};
		return [{ ...row, problem: rowProblem(row) }];
	});
}

export function deliveryRequests(
	rows: readonly DeliveryRow[],
): DeliveryRequest[] {
	return rows
		.filter((row) => row.checked)
		.map((row) => ({
			line: row.line,
			input: {
				item_id: row.line.item.id,
				uom_id: row.uom_id,
				qty: normalizeDecimal(row.qty),
				sales_order_line_id: row.line.id,
			},
		}));
}

export function issueLinesFromPicks(
	requests: readonly DeliveryRequest[],
	suggestions: readonly PickSuggestion[],
): { lines: IssueLineInput[]; problems: string[] } {
	const lines: IssueLineInput[] = [];
	const problems: string[] = [];
	for (const s of suggestions) {
		const request = requests[s.line - 1];
		if (!request) continue;
		const { item } = request.line;
		if (s.error) problems.push(`${item.code}: ${s.error}`);
		else if (dec.sign(s.short_qty_base) > 0)
			problems.push(
				`${item.code}: thiếu ${formatNumber(s.short_qty_base)} ${item.base_uom_code}`,
			);
		for (const pick of s.picks) {
			const exact = dec.cmp(dec.trunc(pick.qty, QTY_SCALE), pick.qty) === 0;
			const qty = dec.trunc(exact ? pick.qty : pick.qty_base, QTY_SCALE);
			if (dec.sign(qty) <= 0) continue;
			lines.push({
				item_id: item.id,
				lot_id: pick.lot.id,
				storage_bin_id: pick.bin.id,
				uom_id: exact ? pick.uom_id : undefined,
				qty,
				sales_order_line_id: request.line.id,
			});
		}
	}
	return { lines, problems };
}

export type ShortLine = {
	line: SalesOrderLine;
	available_qty_base: string;
	short_qty_base: string;
};

export function shortLines(
	lines: readonly SalesOrderLine[],
	availability: readonly SoAvailability[] | undefined,
): ShortLine[] {
	const byLine = new Map((availability ?? []).map((a) => [a.line_id, a]));
	return lines.flatMap((line) => {
		const a = byLine.get(line.id);
		return a && dec.sign(a.short_qty_base) > 0
			? [
					{
						line,
						available_qty_base: a.available_qty_base,
						short_qty_base: a.short_qty_base,
					},
				]
			: [];
	});
}

export const draftIssues = (so: Pick<SalesOrderDetail, "issues">) =>
	so.issues.filter((i) => i.status === "DRAFT");

export const hasRemaining = (so: Pick<SalesOrderDetail, "lines">) =>
	so.lines.some((l) => dec.sign(l.remaining_qty_base) > 0);
