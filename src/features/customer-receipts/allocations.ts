import type { CustomerDocRef } from "#/api/customer-invoice-api";
import type { ReceiptAllocationInput } from "#/api/customer-receipt-api";
import type { ReceivableInvoice } from "#/api/receivable-api";
import { AMOUNT_LIMIT } from "#/features/vendor-payments/constants";
import { dec } from "#/lib/decimal";
import { formatNumber } from "#/lib/format";
import {
	isValidDecimal,
	normalizeDecimal,
	toOptionalDecimal,
} from "#/lib/master-data";

export type OpenDoc = Pick<
	ReceivableInvoice,
	| "id"
	| "invoice_number"
	| "kind"
	| "series"
	| "number"
	| "invoice_date"
	| "due_date"
	| "outstanding_amount"
>;

export type SavedAllocation = {
	invoice: CustomerDocRef;
	amount: string;
	invoice_outstanding: string;
};

export type AllocationDrafts = Record<string, string>;

export type AllocationRow = {
	invoice: OpenDoc;
	selected: boolean;
	amount: string;
	problem: string | null;
};

const byDueDate = (a: OpenDoc, b: OpenDoc) =>
	(a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") ||
	a.invoice_date.localeCompare(b.invoice_date) ||
	a.invoice_number.localeCompare(b.invoice_number);

export function mergeOpenDocs(
	open: readonly OpenDoc[],
	allocations: readonly SavedAllocation[] = [],
	excludeIds: readonly string[] = [],
): OpenDoc[] {
	const known = new Set(open.map((i) => i.id));
	const missing = allocations
		.filter((a) => !known.has(a.invoice.id))
		.map((a) => ({ ...a.invoice, outstanding_amount: a.invoice_outstanding }));
	return [...open, ...missing]
		.filter((i) => !excludeIds.includes(i.id))
		.sort(byDueDate);
}

export const draftsFrom = (
	allocations: readonly SavedAllocation[],
): AllocationDrafts =>
	Object.fromEntries(allocations.map((a) => [a.invoice.id, a.amount]));

function amountProblem(amount: string, outstanding: string) {
	if (normalizeDecimal(amount) === "") return "Nhập số tiền cho chứng từ này";
	if (!isValidDecimal(amount, AMOUNT_LIMIT))
		return "Số tiền phải lớn hơn 0, tối đa 2 chữ số thập phân";
	if (dec.gt(amount, outstanding))
		return `Vượt số còn nợ ${formatNumber(outstanding)}`;
	return null;
}

export const allocationRows = (
	invoices: readonly OpenDoc[],
	drafts: AllocationDrafts,
): AllocationRow[] =>
	invoices.map((invoice) => {
		const amount = drafts[invoice.id];
		return {
			invoice,
			selected: amount !== undefined,
			amount: amount ?? "",
			problem:
				amount === undefined
					? null
					: amountProblem(amount, invoice.outstanding_amount),
		};
	});

export const allocatedTotal = (drafts: AllocationDrafts) =>
	dec.sum(Object.values(drafts));

export function toggleDoc(
	drafts: AllocationDrafts,
	invoice: OpenDoc,
	selected: boolean,
	available: string | undefined,
): AllocationDrafts {
	const { [invoice.id]: _, ...rest } = drafts;
	if (!selected) return rest;
	const left =
		available === undefined
			? invoice.outstanding_amount
			: dec.positive(dec.sub(available, allocatedTotal(rest)));
	const amount = dec.isZero(left)
		? ""
		: dec.min(left, invoice.outstanding_amount);
	return { ...rest, [invoice.id]: amount };
}

export function autoAllocate(
	invoices: readonly OpenDoc[],
	available: string,
): AllocationDrafts {
	const drafts: AllocationDrafts = {};
	let left = dec.positive(available);
	for (const invoice of [...invoices].sort(byDueDate)) {
		if (dec.isZero(left)) break;
		const amount = dec.min(left, invoice.outstanding_amount);
		if (dec.sign(amount) <= 0) continue;
		drafts[invoice.id] = amount;
		left = dec.sub(left, amount);
	}
	return drafts;
}

export function allocationError(
	rows: readonly AllocationRow[],
	drafts: AllocationDrafts,
	available: string | undefined,
): string | null {
	const bad = rows.find((r) => r.problem);
	if (bad) return `Chứng từ ${bad.invoice.invoice_number}: ${bad.problem}`;
	const total = allocatedTotal(drafts);
	if (available !== undefined && dec.gt(total, available))
		return `Tổng phân bổ ${formatNumber(total)} vượt số tiền còn phân bổ được ${formatNumber(available)}`;
	return null;
}

export const allocationInputs = (
	drafts: AllocationDrafts,
): ReceiptAllocationInput[] =>
	Object.entries(drafts).flatMap(([invoice_id, text]) => {
		const amount = toOptionalDecimal(text);
		return amount ? [{ invoice_id, amount }] : [];
	});

export const sameDrafts = (a: AllocationDrafts, b: AllocationDrafts) => {
	const ids = Object.keys(a);
	return (
		ids.length === Object.keys(b).length &&
		ids.every((id) => b[id] !== undefined && dec.cmp(a[id], b[id]) === 0)
	);
};
