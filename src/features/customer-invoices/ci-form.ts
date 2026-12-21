import type {
	CreateCustomerInvoiceInput,
	CustomerInvoice,
	CustomerInvoiceDetail,
	UpdateCustomerInvoiceInput,
} from "#/api/customer-invoice-api";
import type { Currency } from "#/api/types";
import { dec } from "#/lib/decimal";
import { normalizeDecimal, sameDecimal } from "#/lib/master-data";

export const ORDER_CURRENCY = "SO";

export type HeaderValues = {
	series: string;
	number: string;
	invoice_date: string;
	due_date: string;
	currency: string;
	exchange_rate: string;
	amount: string;
	notes: string;
};

export function addDays(ymd: string, days: number) {
	const date = new Date(`${ymd}T00:00:00Z`);
	if (Number.isNaN(date.getTime())) return "";
	date.setUTCDate(date.getUTCDate() + days);
	return date.toISOString().slice(0, 10);
}

export function suggestedDueDate(
	invoiceDate: string,
	termDays: number | null | undefined,
) {
	if (!invoiceDate || termDays == null) return null;
	return addDays(invoiceDate, termDays);
}

function currencyFields(
	value: Pick<HeaderValues, "currency" | "exchange_rate">,
) {
	if (value.currency === ORDER_CURRENCY) return {};
	const currency = value.currency as Currency;
	return {
		currency,
		exchange_rate:
			currency === "USD" ? normalizeDecimal(value.exchange_rate) : undefined,
	};
}

export function createInput(
	kind: CreateCustomerInvoiceInput["kind"],
	customerId: string,
	value: HeaderValues,
): CreateCustomerInvoiceInput {
	const series = value.series.trim();
	const number = value.number.trim();
	const input: CreateCustomerInvoiceInput = {
		kind,
		customer_id: customerId,
		series: number && series ? series : undefined,
		number: number || undefined,
		invoice_date: value.invoice_date,
		due_date: value.due_date || undefined,
		notes: value.notes.trim() || undefined,
	};
	if (kind !== "CREDIT_NOTE") Object.assign(input, currencyFields(value));
	if (kind === "OPENING") input.amount = normalizeDecimal(value.amount);
	return input;
}

export function toHeaderValues(doc: CustomerInvoice | undefined): HeaderValues {
	return {
		series: doc?.series ?? "",
		number: doc?.number ?? "",
		invoice_date: doc?.invoice_date ?? "",
		due_date: doc?.due_date ?? "",
		currency: doc?.currency ?? "VND",
		exchange_rate: doc?.currency === "USD" ? doc.exchange_rate : "",
		amount: doc?.kind === "OPENING" ? doc.subtotal : "",
		notes: doc?.notes ?? "",
	};
}

export function headerPatch(
	value: HeaderValues,
	doc: CustomerInvoice,
): UpdateCustomerInvoiceInput {
	const patch: UpdateCustomerInvoiceInput = {};
	const number = value.number.trim();
	const series = number ? value.series.trim() : "";
	if (number !== (doc.number ?? "")) patch.number = number;
	if (series !== (doc.series ?? "")) patch.series = series;
	if (value.invoice_date !== doc.invoice_date)
		patch.invoice_date = value.invoice_date;
	if ((value.due_date || null) !== doc.due_date)
		patch.due_date = value.due_date || null;
	const notes = value.notes.trim();
	if (notes !== (doc.notes ?? "")) patch.notes = notes;
	if (doc.kind !== "CREDIT_NOTE") {
		const currency = value.currency as Currency;
		if (currency !== doc.currency) patch.currency = currency;
		if (currency === "USD") {
			const rate = normalizeDecimal(value.exchange_rate);
			if (currency !== doc.currency || !sameDecimal(rate, doc.exchange_rate))
				patch.exchange_rate = rate;
		}
	}
	if (doc.kind === "OPENING") {
		const amount = normalizeDecimal(value.amount);
		if (!sameDecimal(amount, doc.subtotal)) patch.amount = amount;
	}
	return patch;
}

export function postBlockedReason(
	invoice: Pick<
		CustomerInvoiceDetail,
		"kind" | "number" | "lines" | "total_amount"
	>,
) {
	if (invoice.kind === "OPENING")
		return dec.sign(invoice.total_amount) > 0
			? undefined
			: "Số tiền nợ phải lớn hơn 0";
	if (!invoice.number) return "Chưa nhập số hoá đơn";
	if (invoice.lines.length === 0) return "Chưa có dòng nào";
	if (dec.sign(invoice.total_amount) <= 0) return "Tổng tiền phải lớn hơn 0";
	return undefined;
}
