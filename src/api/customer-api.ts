import type { FetchAPI } from "./api";
import type { Page, PageQuery } from "./types";

export type CustomerRef = {
	id: string;
	code: string;
	name: string;
	is_active: boolean;
};

export type Customer = CustomerRef & {
	alias: string | null;
	tax_code: string | null;
	address: string | null;
	phone: string | null;
	email: string | null;
	contact_name: string | null;
	payment_term_days: number | null;
	notes: string | null;
	created_at: string;
	updated_at: string;
};

export type CustomerAddress = {
	id: string;
	label: string;
	address: string;
	contact_name: string | null;
	phone: string | null;
	is_default: boolean;
};

export type CustomerListQuery = PageQuery & {
	is_active?: boolean;
};

export type CreateCustomerInput = {
	code: string;
	name: string;
	alias?: string;
	tax_code?: string;
	address?: string;
	phone?: string;
	email?: string;
	contact_name?: string;
	payment_term_days?: number | null;
	notes?: string;
};

export type UpdateCustomerInput = Partial<CreateCustomerInput> & {
	is_active?: boolean;
};

export type CustomerAddressInput = {
	label: string;
	address: string;
	contact_name?: string;
	phone?: string;
	is_default?: boolean;
};

export type UpdateCustomerAddressInput = Partial<CustomerAddressInput>;

export class CustomerApi {
	constructor(private readonly http: FetchAPI) {}

	list(query: CustomerListQuery) {
		return this.http.get<Page<Customer>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<Customer>(`/${id}`);
	}

	create(input: CreateCustomerInput) {
		return this.http.post<Customer>("", input);
	}

	update(id: string, input: UpdateCustomerInput) {
		return this.http.patch<Customer>(`/${id}`, input);
	}

	remove(id: string) {
		return this.http.delete<void>(`/${id}`);
	}

	addresses(id: string) {
		return this.http.get<CustomerAddress[]>(`/${id}/addresses`);
	}

	addAddress(id: string, input: CustomerAddressInput) {
		return this.http.post<CustomerAddress>(`/${id}/addresses`, input);
	}

	updateAddress(
		id: string,
		addressId: string,
		input: UpdateCustomerAddressInput,
	) {
		return this.http.patch<CustomerAddress>(
			`/${id}/addresses/${addressId}`,
			input,
		);
	}

	removeAddress(id: string, addressId: string) {
		return this.http.delete<void>(`/${id}/addresses/${addressId}`);
	}
}
