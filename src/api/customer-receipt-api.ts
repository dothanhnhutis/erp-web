import type { FetchAPI } from "./api";
import type { CustomerRef } from "./customer-api";
import type { CustomerDocRef } from "./customer-invoice-api";
import type { UserRef } from "./stock-types";
import type {
	Currency,
	DateString,
	Decimal,
	DocumentEvent,
	Page,
	PageQuery,
} from "./types";
import type { PaymentMethod, PaymentStatus } from "./vendor-payment-api";

export type ReceiptStatus = PaymentStatus;

export type ReceiptMethod = PaymentMethod;

export type CustomerReceipt = {
	id: string;
	receipt_number: string;
	customer: CustomerRef;
	receipt_date: DateString;
	method: ReceiptMethod;
	reference_no: string | null;
	currency: Currency;
	exchange_rate: Decimal;
	amount: Decimal;
	allocated_amount: Decimal;
	unallocated_amount: Decimal;
	amount_vnd: Decimal;
	notes: string | null;
	status: ReceiptStatus;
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

export type ReceiptAllocation = {
	id: string;
	invoice: CustomerDocRef;
	amount: Decimal;
	invoice_total: Decimal;
	invoice_outstanding: Decimal;
};

export type CustomerReceiptDetail = CustomerReceipt & {
	allocations: ReceiptAllocation[];
	events: DocumentEvent[];
};

export type CustomerReceiptListQuery = PageQuery & {
	status?: ReceiptStatus;
	customer_id?: string;
	method?: ReceiptMethod;
	has_unallocated?: boolean;
	date_from?: DateString;
	date_to?: DateString;
};

export type ReceiptAllocationInput = { invoice_id: string; amount: Decimal };

export type CreateCustomerReceiptInput = {
	customer_id: string;
	receipt_date: DateString;
	method: ReceiptMethod;
	reference_no?: string;
	currency?: Currency;
	exchange_rate?: Decimal;
	amount: Decimal;
	notes?: string;
	allocations: ReceiptAllocationInput[];
};

export type UpdateCustomerReceiptInput = {
	receipt_date?: DateString;
	method?: ReceiptMethod;
	reference_no?: string;
	currency?: Currency;
	exchange_rate?: Decimal;
	amount?: Decimal;
	notes?: string;
};

export class CustomerReceiptApi {
	constructor(private readonly http: FetchAPI) {}

	list(query: CustomerReceiptListQuery) {
		return this.http.get<Page<CustomerReceipt>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<CustomerReceiptDetail>(`/${id}`);
	}

	create(input: CreateCustomerReceiptInput) {
		return this.http.post<CustomerReceiptDetail>("", input);
	}

	update(id: string, revision: number, input: UpdateCustomerReceiptInput) {
		return this.http.patch<CustomerReceiptDetail>(`/${id}`, {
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
		allocations: ReceiptAllocationInput[],
	) {
		return this.http.put<CustomerReceiptDetail>(`/${id}/allocations`, {
			revision,
			allocations,
		});
	}

	addAllocations(
		id: string,
		revision: number,
		allocations: ReceiptAllocationInput[],
	) {
		return this.http.post<CustomerReceiptDetail>(`/${id}/allocations`, {
			revision,
			allocations,
		});
	}

	submit(id: string, revision: number) {
		return this.http.post<CustomerReceiptDetail>(`/${id}/submit`, {
			revision,
		});
	}

	approve(id: string, revision: number) {
		return this.http.post<CustomerReceiptDetail>(`/${id}/approve`, {
			revision,
		});
	}

	reject(id: string, reason: string) {
		return this.http.post<CustomerReceiptDetail>(`/${id}/reject`, { reason });
	}

	cancel(id: string, reason: string) {
		return this.http.post<CustomerReceiptDetail>(`/${id}/cancel`, { reason });
	}
}
