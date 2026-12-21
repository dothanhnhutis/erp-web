import { getFile } from "#/lib/file-export";
import type { FetchAPI } from "./api";
import type { CustomerRef } from "./customer-api";
import type { CustomerInvoiceKind } from "./customer-invoice-api";
import type { PayableAmounts } from "./payable-api";
import type { Currency, DateString, Decimal, Page, PageQuery } from "./types";

export type ReceivableAmounts = PayableAmounts;

export type CustomerReceivable = ReceivableAmounts & {
	customer: CustomerRef;
	currency: Currency;
};

export type ReceivableTotal = ReceivableAmounts & { currency: Currency };

export type ReceivableSummary = {
	as_of: DateString;
	items: CustomerReceivable[];
	totals: ReceivableTotal[];
};

export type ReceivableSummaryQuery = {
	as_of?: DateString;
	q?: string;
	customer_id?: string;
};

export type ReceivableInvoice = {
	id: string;
	invoice_number: string;
	kind: CustomerInvoiceKind;
	series: string | null;
	number: string | null;
	customer: CustomerRef;
	invoice_date: DateString;
	due_date: DateString | null;
	currency: Currency;
	exchange_rate: Decimal;
	total_amount: Decimal;
	paid_amount: Decimal;
	outstanding_amount: Decimal;
	days_overdue: number | null;
};

export type ReceivableInvoiceQuery = PageQuery & {
	as_of?: DateString;
	customer_id?: string;
	kind?: CustomerInvoiceKind;
	currency?: Currency;
	overdue?: boolean;
	due_to?: DateString;
};

export class ReceivableApi {
	constructor(private readonly http: FetchAPI) {}

	summary(query: ReceivableSummaryQuery) {
		return this.http.get<ReceivableSummary>("/summary", { params: query });
	}

	exportSummary(query: ReceivableSummaryQuery) {
		return getFile(this.http, "/summary/export", query);
	}

	invoices(query: ReceivableInvoiceQuery) {
		return this.http.get<Page<ReceivableInvoice>>("/invoices", {
			params: query,
		});
	}

	exportInvoices(query: ReceivableInvoiceQuery) {
		return getFile(this.http, "/invoices/export", query);
	}
}
