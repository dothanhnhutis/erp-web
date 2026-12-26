import type { FetchAPI } from "./api";
import type { UserRef, VendorRef } from "./stock-types";
import type {
	Currency,
	DateString,
	Decimal,
	DocumentEvent,
	Page,
	PageQuery,
} from "./types";

export type PaymentStatus =
	| "DRAFT"
	| "PENDING_APPROVAL"
	| "POSTED"
	| "CANCELLED";

export type PaymentMethod = "CASH" | "BANK_TRANSFER";

export type VendorPayment = {
	id: string;
	payment_number: string;
	vendor: VendorRef;
	payment_date: DateString;
	method: PaymentMethod;
	reference_no: string | null;
	currency: Currency;
	exchange_rate: Decimal;
	amount: Decimal;
	allocated_amount: Decimal;
	unallocated_amount: Decimal;
	amount_vnd: Decimal;
	notes: string | null;
	status: PaymentStatus;
	revision: number;
	created_by: UserRef;
	submitted_by: UserRef | null;
	submitted_at: string | null;
	approved_by: UserRef | null;
	approved_at: string | null;
	rejected_by: UserRef | null;
	rejected_at: string | null;
	reject_reason: string | null;
	cancelled_by: UserRef | null;
	cancelled_at: string | null;
	cancel_reason: string | null;
	created_at: string;
	updated_at: string;
};

export type PaymentAllocation = {
	id: string;
	invoice: {
		id: string;
		invoice_number: string;
		number: string;
		invoice_date: DateString;
		due_date: DateString | null;
	};
	amount: Decimal;
	invoice_total: Decimal;
	invoice_outstanding: Decimal;
};

export type VendorPaymentDetail = VendorPayment & {
	allocations: PaymentAllocation[];
	events: DocumentEvent[];
};

export type VendorPaymentListQuery = PageQuery & {
	status?: PaymentStatus;
	vendor_id?: string;
	method?: PaymentMethod;
	has_unallocated?: boolean;
	date_from?: DateString;
	date_to?: DateString;
};

export type AllocationInput = { invoice_id: string; amount: Decimal };

export type CreateVendorPaymentInput = {
	vendor_id: string;
	payment_date: DateString;
	method: PaymentMethod;
	reference_no?: string;
	currency?: Currency;
	exchange_rate?: Decimal;
	amount: Decimal;
	notes?: string;
	allocations: AllocationInput[];
};

export type UpdateVendorPaymentInput = {
	payment_date?: DateString;
	method?: PaymentMethod;
	reference_no?: string;
	currency?: Currency;
	exchange_rate?: Decimal;
	amount?: Decimal;
	notes?: string;
};

export type InvoicePayment = {
	payment_id: string;
	payment_number: string;
	payment_date: DateString;
	method: PaymentMethod;
	status: PaymentStatus;
	amount: Decimal;
};

export class VendorPaymentApi {
	constructor(
		private readonly http: FetchAPI,
		private readonly invoices: FetchAPI,
	) {}

	list(query: VendorPaymentListQuery) {
		return this.http.get<Page<VendorPayment>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<VendorPaymentDetail>(`/${id}`);
	}

	forInvoice(invoiceId: string) {
		return this.invoices.get<InvoicePayment[]>(`/${invoiceId}/payments`);
	}

	create(input: CreateVendorPaymentInput) {
		return this.http.post<VendorPaymentDetail>("", input);
	}

	update(id: string, revision: number, input: UpdateVendorPaymentInput) {
		return this.http.patch<VendorPaymentDetail>(`/${id}`, {
			revision,
			...input,
		});
	}

	remove(id: string) {
		return this.http.delete<void>(`/${id}`);
	}

	replaceAllocations(
		id: string,
		revision: number,
		allocations: AllocationInput[],
	) {
		return this.http.put<VendorPaymentDetail>(`/${id}/allocations`, {
			revision,
			allocations,
		});
	}

	addAllocations(id: string, revision: number, allocations: AllocationInput[]) {
		return this.http.post<VendorPaymentDetail>(`/${id}/allocations`, {
			revision,
			allocations,
		});
	}

	submit(id: string, revision: number) {
		return this.http.post<VendorPaymentDetail>(`/${id}/submit`, { revision });
	}

	approve(id: string, revision: number) {
		return this.http.post<VendorPaymentDetail>(`/${id}/approve`, { revision });
	}

	reject(id: string, reason: string) {
		return this.http.post<VendorPaymentDetail>(`/${id}/reject`, { reason });
	}

	cancel(id: string, reason: string) {
		return this.http.post<VendorPaymentDetail>(`/${id}/cancel`, { reason });
	}
}
