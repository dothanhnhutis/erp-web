import type {
	CustomerReturnLine,
	ReturnableLine,
	ReturnLineInput,
} from "#/api/customer-return-api";
import { QTY_LIMIT } from "#/features/stock-docs/constants";
import { dec } from "#/lib/decimal";
import { formatNumber } from "#/lib/format";
import { isValidDecimal, normalizeDecimal } from "#/lib/master-data";

type ReturnedLine = Pick<
	CustomerReturnLine,
	"id" | "issue_line_id" | "qty_base"
>;

type BinChoice = { id: string };

export type ReturnDraft<B extends BinChoice = BinChoice> = {
	qty?: string;
	bin?: B | null;
};
export type ReturnDrafts<B extends BinChoice = BinChoice> = Record<
	string,
	ReturnDraft<B>
>;

export type ReturnRow<B extends BinChoice = BinChoice> = {
	line: ReturnableLine;
	remaining_qty_base: string;
	full_qty: string | undefined;
	qty: string;
	bin: B | null;
	qtyProblem?: string;
	binProblem?: string;
};

export function remainingToReturn(
	line: Pick<ReturnableLine, "issue_line_id" | "returnable_qty_base">,
	inReturn: readonly ReturnedLine[] = [],
	exceptLineId?: string,
) {
	const taken = dec.sum(
		inReturn
			.filter(
				(l) => l.issue_line_id === line.issue_line_id && l.id !== exceptLineId,
			)
			.map((l) => l.qty_base),
	);
	return dec.positive(dec.sub(line.returnable_qty_base, taken));
}

export function fullReturnQty(
	line: Pick<ReturnableLine, "conversion_factor">,
	remainingBase: string,
) {
	const factor = line.conversion_factor;
	const qty = dec.trunc(dec.div(remainingBase, factor), QTY_LIMIT.scale);
	return dec.cmp(dec.mul(qty, factor), remainingBase) === 0 ? qty : undefined;
}

export function returnQtyProblem(
	qty: string,
	factor: string,
	remainingBase: string,
	baseUomCode: string,
) {
	if (!isValidDecimal(qty, QTY_LIMIT))
		return `Nhập số lớn hơn 0, tối đa ${QTY_LIMIT.scale} chữ số thập phân`;
	if (dec.gt(dec.mul(qty, factor), remainingBase))
		return `Vượt số khách còn giữ (${formatNumber(remainingBase)} ${baseUomCode})`;
	return undefined;
}

export function returnRows<B extends BinChoice>(
	lines: readonly ReturnableLine[],
	drafts: ReturnDrafts<B>,
): ReturnRow<B>[] {
	return lines.flatMap((line) => {
		const remaining = remainingToReturn(line);
		if (dec.isZero(remaining)) return [];
		const draft = drafts[line.issue_line_id];
		const qty = draft?.qty ?? "";
		const bin = draft?.bin ?? null;
		const filled = qty.trim() !== "";
		return [
			{
				line,
				remaining_qty_base: remaining,
				full_qty: fullReturnQty(line, remaining),
				qty,
				bin,
				qtyProblem: filled
					? returnQtyProblem(
							qty,
							line.conversion_factor,
							remaining,
							line.item.base_uom_code,
						)
					: undefined,
				binProblem: filled && !bin ? "Chọn vị trí hàng trả" : undefined,
			},
		];
	});
}

export function pickReturnBin<B extends BinChoice>(
	lines: readonly ReturnableLine[],
	drafts: ReturnDrafts<B>,
	issueLineId: string,
	bin: B | null,
): ReturnDrafts<B> {
	const picked = lines.find((l) => l.issue_line_id === issueLineId);
	const next = { ...drafts, [issueLineId]: { ...drafts[issueLineId], bin } };
	if (!bin || !picked) return next;
	for (const line of lines) {
		const draft = next[line.issue_line_id];
		if (line.item.item_type === picked.item.item_type && !draft?.bin)
			next[line.issue_line_id] = { ...draft, bin };
	}
	return next;
}

export const rowsToReturn = <B extends BinChoice>(
	rows: readonly ReturnRow<B>[],
) => rows.filter((r) => r.qty.trim() !== "");

export function returnLineInputs<B extends BinChoice>(
	rows: readonly ReturnRow<B>[],
): ReturnLineInput[] {
	return rowsToReturn(rows).flatMap((r) =>
		r.bin
			? [
					{
						issue_line_id: r.line.issue_line_id,
						storage_bin_id: r.bin.id,
						uom_id: r.line.uom_id,
						qty: normalizeDecimal(r.qty),
					},
				]
			: [],
	);
}
