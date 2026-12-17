import { getExcel } from "#/lib/excel-export";
import type { FetchAPI } from "./api";
import type { VendorRef } from "./stock-types";
import type { Currency, DateString, Decimal, Page, PageQuery } from "./types";

export type PayableAmounts = {
	outstanding: Decimal;
	not_due: Decimal;
	overdue_1_30: Decimal;
	overdue_31_60: Decimal;
	overdue_61_90: Decimal;
	overdue_over_90: Decimal;
	no_due_date: Decimal;
	advance: Decimal;
	net: Decimal;
};

export type VendorPayable = PayableAmounts & {
	vendor: VendorRef;
	currency: Currency;
};

export type PayableTotal = PayableAmounts & { currency: Currency };

export type PayableSummary = {
	as_of: DateString;
	items: VendorPayable[];
	totals: PayableTotal[];
};

export type PayableSummaryQuery = { as_of?: DateString; q?: string };

export type PayableInvoice = {
	id: string;
	invoice_number: string;
	series: string | null;
	number: string;
	vendor: VendorRef;
	invoice_date: DateString;
	due_date: DateString | null;
	currency: Currency;
	exchange_rate: Decimal;
	total_amount: Decimal;
	paid_amount: Decimal;
	outstanding_amount: Decimal;
	days_overdue: number | null;
};

export type PayableInvoiceQuery = PageQuery & {
	as_of?: DateString;
	vendor_id?: string;
	currency?: Currency;
	overdue?: boolean;
	due_to?: DateString;
};

export class PayableApi {
	constructor(private readonly http: FetchAPI) {}

	summary(query: PayableSummaryQuery) {
		return this.http.get<PayableSummary>("/summary", { params: query });
	}

	exportSummary(query: PayableSummaryQuery) {
		return getExcel(this.http, "/summary/export", query);
	}

	exportInvoices(query: PayableInvoiceQuery) {
		return getExcel(this.http, "/invoices/export", query);
	}

	invoices(query: PayableInvoiceQuery) {
		return this.http.get<Page<PayableInvoice>>("/invoices", { params: query });
	}
}
