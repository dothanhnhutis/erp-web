import type { FetchAPI } from "./api";
import type { Page, PageQuery } from "./types";

export type ItemType =
	| "RAW_MATERIAL"
	| "PACKAGING"
	| "FINISHED_GOOD"
	| "SEMI_FINISHED"
	| "SOLVENT";

/** Hàng kèm trong danh sách hàng của NCC / dòng phiếu */
export type ItemRef = {
	id: string;
	code: string;
	name: string;
	item_type: ItemType;
	/** Đơn vị của các số lượng `*_base` */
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
	/** Mã hàng theo cách gọi của NCC (không trùng trong cùng NCC) */
	vendor_item_code: string | null;
	/** Tên hàng theo cách gọi của NCC */
	vendor_item_name: string | null;
	created_at: string;
};

/** Thay toàn bộ mã / tên của NCC; vắng mặt / `""` = không có */
export type PutVendorItemInput = {
	vendor_item_code?: string;
	vendor_item_name?: string;
};

/**
 * `q` tìm trong mã, tên, tên gọi khác, MST, SĐT, email.
 * Sort: `code` | `name` | `created_at` | `updated_at` (mặc định `code:asc`).
 */
export type VendorListQuery = PageQuery & {
	is_active?: boolean;
	/** Chỉ NCC có hàng này trong danh sách */
	item_id?: string;
};

/** Sắp theo mã hàng; `q` tìm trong mã, tên, tên gọi khác của hàng và mã / tên của NCC */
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

/** Text `""` = xoá giá trị */
export type UpdateVendorInput = Partial<CreateVendorInput> & {
	is_active?: boolean;
};

/** `/vendors` (VENDOR_*) */
export class VendorApi {
	constructor(private readonly http: FetchAPI) {}

	list(query: VendorListQuery) {
		// Path rỗng: BE không khớp `/vendors/` (404)
		return this.http.get<Page<Vendor>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<Vendor>(`/${id}`);
	}

	/** Hàng NCC cung cấp. Phiếu mua hàng chỉ đặt được hàng có trong danh sách này */
	items(id: string, query: VendorItemListQuery) {
		return this.http.get<Page<VendorItem>>(`/${id}/items`, { params: query });
	}

	/** Mã trùng → 409 */
	create(input: CreateVendorInput) {
		return this.http.post<Vendor>("", input);
	}

	update(id: string, input: UpdateVendorInput) {
		return this.http.patch<Vendor>(`/${id}`, input);
	}

	/** Đã có phiếu mua hàng → 409 (hãy tắt) */
	remove(id: string) {
		return this.http.delete<void>(`/${id}`);
	}

	/**
	 * Thêm → 201, đã có → 200 (thay mã / tên của NCC). Thêm hàng đang tắt / mã NCC trùng → 409;
	 * hàng không quản lý tồn kho → 422
	 */
	putItem(id: string, itemId: string, input: PutVendorItemInput) {
		return this.http.put<VendorItem>(`/${id}/items/${itemId}`, input);
	}

	removeItem(id: string, itemId: string) {
		return this.http.delete<void>(`/${id}/items/${itemId}`);
	}
}
