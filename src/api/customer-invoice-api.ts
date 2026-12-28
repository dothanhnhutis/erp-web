import type { FetchAPI } from "./api";
import type { CustomerRef } from "./customer-api";
import type { ItemRef, UserRef } from "./stock-types";
import type { Currency, DateString, Decimal, Page, PageQuery } from "./types";
import type { InvoicePaymentStatus } from "./vendor-invoice-api";

export type CustomerInvoiceKind = "INVOICE" | "CREDIT_NOTE" | "OPENING";

export type CustomerInvoiceStatus = "DRAFT" | "POSTED" | "CANCELLED";

export type CustomerInvoiceLineType = "GOODS" | "OTHER";

export type CustomerDocRef = {
	id: string;
	invoice_number: string;
	kind: CustomerInvoiceKind;
	series: string | null;
	number: string | null;
	invoice_date: DateString;
	due_date: DateString | null;
};

export type OriginalInvoiceRef = {
	id: string;
	invoice_number: string;
	series: string | null;
	number: string | null;
	invoice_date: DateString;
};

export type CustomerInvoice = {
	id: string;
	invoice_number: string;
	kind: CustomerInvoiceKind;
	customer: CustomerRef;
	original_invoice: OriginalInvoiceRef | null;
	series: string | null;
	number: string | null;
	invoice_date: DateString;
	due_date: DateString | null;
	currency: Currency;
	exchange_rate: Decimal;
	subtotal: Decimal;
	tax_amount: Decimal;
	total_amount: Decimal;
	total_amount_vnd: Decimal;
	paid_amount: Decimal | null;
	outstanding_amount: Decimal | null;
	payment_status: InvoicePaymentStatus | null;
	applied_amount: Decimal | null;
	unapplied_amount: Decimal | null;
	status: CustomerInvoiceStatus;
	notes: string | null;
	revision: number;
	line_count: number;
	issue_numbers: string[];
	so_numbers: string[];
	return_numbers: string[];
	created_by: UserRef;
	posted_by: UserRef | null;
	posted_at: string | null;
	cancelled_by: UserRef | null;
	cancelled_at: string | null;
	cancel_reason: string | null;
	created_at: string;
	updated_at: string;
};

export type CustomerInvoiceLine = {
	id: string;
	line_no: number;
	line_type: CustomerInvoiceLineType;
	issue_line: {
		id: string;
		issue_id: string;
		issue_number: string;
		line_no: number;
		lot_code: string | null;
	} | null;
	return_line: {
		id: string;
		return_id: string;
		return_number: string;
		line_no: number;
		lot_code: string | null;
	} | null;
	sales_order: { id: string; so_number: string } | null;
	item: ItemRef | null;
	uom_code: string | null;
	uom_name: string | null;
	conversion_factor: Decimal | null;
	description: string | null;
	qty: Decimal;
	qty_base: Decimal | null;
	unit_price: Decimal;
	vat_rate_pct: Decimal;
	line_amount: Decimal;
	line_vat_amount: Decimal;
	notes: string | null;
	created_at: string;
	updated_at: string;
};

export type SettlementSourceKind = "RECEIPT" | "CREDIT_NOTE";

export type CustomerSettlement = {
	id: string;
	amount: Decimal;
	source_kind: SettlementSourceKind;
	source_id: string;
	source_number: string;
	source_date: DateString;
	source_status: string;
	target: CustomerDocRef;
};

export type CustomerInvoiceDetail = CustomerInvoice & {
	lines: CustomerInvoiceLine[];
	settlements: CustomerSettlement[];
};

export type CustomerInvoiceListQuery = PageQuery & {
	kind?: CustomerInvoiceKind;
	status?: CustomerInvoiceStatus;
	customer_id?: string;
	payment_status?: InvoicePaymentStatus;
	date_from?: DateString;
	date_to?: DateString;
};

export type CustomerInvoiceLineInput = {
	issue_line_id?: string;
	return_line_id?: string;
	line_type?: CustomerInvoiceLineType;
	description?: string;
	qty: Decimal;
	unit_price?: Decimal;
	vat_rate_pct?: Decimal;
	notes?: string;
};

export type UpdateCustomerInvoiceLineInput = {
	qty?: Decimal;
	unit_price?: Decimal;
	vat_rate_pct?: Decimal;
	description?: string;
	notes?: string;
};

export type CreateCustomerInvoiceInput = {
	kind: CustomerInvoiceKind;
	customer_id: string;
	original_invoice_id?: string;
	series?: string;
	number?: string;
	invoice_date: DateString;
	due_date?: DateString;
	currency?: Currency;
	exchange_rate?: Decimal;
	amount?: Decimal;
	notes?: string;
	issue_ids?: string[];
	return_ids?: string[];
	lines?: CustomerInvoiceLineInput[];
};

export type UpdateCustomerInvoiceInput = {
	series?: string;
	number?: string;
	invoice_date?: DateString;
	due_date?: DateString | null;
	currency?: Currency;
	exchange_rate?: Decimal;
	amount?: Decimal;
	notes?: string;
};

export type InvoiceableLine = {
	issue_line_id: string;
	issue_id: string;
	issue_number: string;
	issued_at: string;
	customer: CustomerRef;
	so_id: string | null;
	so_number: string | null;
	line_no: number;
	item: ItemRef;
	lot_code: string | null;
	uom_code: string;
	issued_qty: Decimal;
	invoiced_qty: Decimal;
	remaining_qty: Decimal;
	unit_price: Decimal | null;
	vat_rate_pct: Decimal;
	currency: Currency;
};

export type CreditableLine = {
	return_line_id: string;
	return_id: string;
	return_number: string;
	returned_at: string;
	line_no: number;
	item: ItemRef;
	lot_code: string | null;
	uom_code: string;
	returned_qty: Decimal;
	credited_qty: Decimal;
	remaining_qty: Decimal;
	unit_price: Decimal;
	vat_rate_pct: Decimal;
};

export type InvoiceableQuery = { customer_id?: string; q?: string };

export type SettlementInput = { invoice_id: string; amount: Decimal };

const PICK_LIMIT = 100;

const itemsOf = <T>(data: T[] | Page<T>) =>
	Array.isArray(data) ? data : data.items;

export class CustomerInvoiceApi {
	constructor(private readonly http: FetchAPI) {}

	list(query: CustomerInvoiceListQuery) {
		return this.http.get<Page<CustomerInvoice>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<CustomerInvoiceDetail>(`/${id}`);
	}

	async invoiceable(query: InvoiceableQuery) {
		const { data } = await this.http.get<
			InvoiceableLine[] | Page<InvoiceableLine>
		>("/invoiceable", { params: { ...query, page_size: PICK_LIMIT } });
		return itemsOf(data);
	}

	async creditable(invoiceId: string) {
		const { data } = await this.http.get<
			CreditableLine[] | Page<CreditableLine>
		>("/creditable", {
			params: { invoice_id: invoiceId, page_size: PICK_LIMIT },
		});
		return itemsOf(data);
	}

	create(input: CreateCustomerInvoiceInput) {
		return this.http.post<CustomerInvoiceDetail>("", input);
	}

	update(id: string, revision: number, input: UpdateCustomerInvoiceInput) {
		return this.http.patch<CustomerInvoiceDetail>(`/${id}`, {
			revision,
			...input,
		});
	}

	remove(id: string) {
		return this.http.delete<void>(`/${id}`);
	}

	addLine(id: string, input: CustomerInvoiceLineInput) {
		return this.http.post<CustomerInvoiceDetail>(`/${id}/lines`, input);
	}

	updateLine(
		id: string,
		lineId: string,
		input: UpdateCustomerInvoiceLineInput,
	) {
		return this.http.patch<CustomerInvoiceDetail>(
			`/${id}/lines/${lineId}`,
			input,
		);
	}

	removeLine(id: string, lineId: string) {
		return this.http.delete<void>(`/${id}/lines/${lineId}`);
	}

	reorderLines(id: string, lineIds: string[]) {
		return this.http.put<CustomerInvoiceDetail>(`/${id}/lines/order`, {
			line_ids: lineIds,
		});
	}

	post(id: string, revision: number) {
		return this.http.post<CustomerInvoiceDetail>(`/${id}/post`, { revision });
	}

	cancel(id: string, reason: string) {
		return this.http.post<CustomerInvoiceDetail>(`/${id}/cancel`, { reason });
	}

	settle(id: string, revision: number, allocations: SettlementInput[]) {
		return this.http.post<CustomerInvoiceDetail>(`/${id}/settlements`, {
			revision,
			allocations,
		});
	}
}
