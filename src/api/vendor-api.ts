import type { FetchAPI } from "./api";
import type { Page, PageQuery } from "./types";

export type ItemType =
	| "RAW_MATERIAL"
	| "PACKAGING"
	| "FINISHED_GOOD"
	| "SEMI_FINISHED"
	| "SOLVENT";

export type ItemRef = {
	id: string;
	code: string;
	name: string;
	item_type: ItemType;
	base_uom_code: string;
	is_active: boolean;
};

export type VendorRef = {
	id: string;
	code: string;
	name: string;
	is_active: boolean;
};

export type Vendor = VendorRef & {
	alias: string | null;
	tax_code: string | null;
	address: string | null;
	phone: string | null;
	email: string | null;
	notes: string | null;
	created_at: string;
	updated_at: string;
};

export type VendorItem = {
	vendor_id: string;
	item: ItemRef;
	vendor_item_code: string | null;
	vendor_item_name: string | null;
	created_at: string;
};

export type PutVendorItemInput = {
	vendor_item_code?: string;
	vendor_item_name?: string;
};

export type VendorListQuery = PageQuery & {
	is_active?: boolean;
	item_id?: string;
};

export type VendorItemListQuery = Omit<PageQuery, "sort"> & {
	is_active?: boolean;
};

export type CreateVendorInput = {
	code: string;
	name: string;
	alias?: string;
	tax_code?: string;
	address?: string;
	phone?: string;
	email?: string;
	notes?: string;
};

export type UpdateVendorInput = Partial<CreateVendorInput> & {
	is_active?: boolean;
};

export class VendorApi {
	constructor(private readonly http: FetchAPI) {}

	list(query: VendorListQuery) {
		return this.http.get<Page<Vendor>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<Vendor>(`/${id}`);
	}

	items(id: string, query: VendorItemListQuery) {
		return this.http.get<Page<VendorItem>>(`/${id}/items`, { params: query });
	}

	create(input: CreateVendorInput) {
		return this.http.post<Vendor>("", input);
	}

	update(id: string, input: UpdateVendorInput) {
		return this.http.patch<Vendor>(`/${id}`, input);
	}

	remove(id: string) {
		return this.http.delete<void>(`/${id}`);
	}

	putItem(id: string, itemId: string, input: PutVendorItemInput) {
		return this.http.put<VendorItem>(`/${id}/items/${itemId}`, input);
	}

	removeItem(id: string, itemId: string) {
		return this.http.delete<void>(`/${id}/items/${itemId}`);
	}
}
