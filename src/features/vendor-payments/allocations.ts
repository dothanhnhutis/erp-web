import type { PayableInvoice } from "#/api/payable-api";
import type {
	AllocationInput,
	PaymentAllocation,
} from "#/api/vendor-payment-api";
import { dec } from "#/lib/decimal";
import { formatNumber } from "#/lib/format";
import {
	isValidDecimal,
	normalizeDecimal,
	toOptionalDecimal,
} from "#/lib/master-data";
import { AMOUNT_LIMIT } from "./constants";

export type OpenInvoice = Pick<
	PayableInvoice,
	| "id"
	| "invoice_number"
	| "number"
	| "invoice_date"
	| "due_date"
	| "outstanding_amount"
>;

export type AllocationDrafts = Record<string, string>;

export type AllocationRow = {
	invoice: OpenInvoice;
	selected: boolean;
	amount: string;
	problem: string | null;
};

const byDueDate = (a: OpenInvoice, b: OpenInvoice) =>
	(a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") ||
	a.invoice_date.localeCompare(b.invoice_date) ||
	a.invoice_number.localeCompare(b.invoice_number);

export function mergeOpenInvoices(
	open: readonly OpenInvoice[],
	allocations: readonly PaymentAllocation[] = [],
): OpenInvoice[] {
	const known = new Set(open.map((i) => i.id));
	const missing = allocations
		.filter((a) => !known.has(a.invoice.id))
		.map((a) => ({ ...a.invoice, outstanding_amount: a.invoice_outstanding }));
	return [...open, ...missing].sort(byDueDate);
}

export const draftsFrom = (
	allocations: readonly PaymentAllocation[],
): AllocationDrafts =>
	Object.fromEntries(allocations.map((a) => [a.invoice.id, a.amount]));

function amountProblem(amount: string, outstanding: string) {
	if (normalizeDecimal(amount) === "")
		return "Nhập số tiền trả cho hoá đơn này";
	if (!isValidDecimal(amount, AMOUNT_LIMIT))
		return "Số tiền phải lớn hơn 0, tối đa 2 chữ số thập phân";
	if (dec.gt(amount, outstanding))
		return `Vượt số còn nợ ${formatNumber(outstanding)}`;
	return null;
}

export const allocationRows = (
	invoices: readonly OpenInvoice[],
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

export function toggleInvoice(
	drafts: AllocationDrafts,
	invoice: OpenInvoice,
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
	invoices: readonly OpenInvoice[],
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
	if (bad) return `Hoá đơn ${bad.invoice.invoice_number}: ${bad.problem}`;
	const total = allocatedTotal(drafts);
	if (available !== undefined && dec.gt(total, available))
		return `Tổng phân bổ ${formatNumber(total)} vượt số tiền còn phân bổ được ${formatNumber(available)}`;
	return null;
}

export const allocationInputs = (drafts: AllocationDrafts): AllocationInput[] =>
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
