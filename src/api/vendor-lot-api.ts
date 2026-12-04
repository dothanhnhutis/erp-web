import type { FetchAPI } from "./api";
import type {
	DownloadUrl,
	FileInfo,
	ItemRef,
	PartialDate,
	VendorRef,
} from "./stock-types";
import type { Page, PageQuery } from "./types";

/** Lô của nhà cung cấp (số lô in trên bao bì NCC) + COA */
export type VendorLot = {
	id: string;
	item: ItemRef;
	/** `null` = mua lẻ, không có NCC trong danh mục */
	vendor: VendorRef | null;
	vendor_lot_code: string;
	manufacturer: string | null;
	mfg_date: PartialDate | null;
	expiry_date: PartialDate | null;
	is_expired: boolean;
	coa: FileInfo | null;
	notes: string | null;
	/** Số lô nội bộ đang gắn lô NCC này */
	lot_count: number;
	created_at: string;
	updated_at: string;
};

/** Sort: `vendor_lot_code` | `item_code` | `expiry_date` | `created_at` (mặc định `created_at:desc`) */
export type VendorLotListQuery = PageQuery & {
	item_id?: string;
	vendor_id?: string;
	has_coa?: boolean;
	expired?: boolean;
};

export type CreateVendorLotInput = {
	item_id: string;
	vendor_id?: string | null;
	vendor_lot_code: string;
	manufacturer?: string | null;
	mfg_date?: PartialDate | null;
	expiry_date?: PartialDate | null;
	notes?: string | null;
};

/** Không đổi được hàng / NCC. Text `""` = xoá; ngày `null` = xoá */
export type UpdateVendorLotInput = {
	vendor_lot_code?: string;
	manufacturer?: string;
	mfg_date?: PartialDate | null;
	expiry_date?: PartialDate | null;
	notes?: string;
};

export class VendorLotApi {
	constructor(private readonly http: FetchAPI) {}

	/** STOCK_VIEW */
	list(query: VendorLotListQuery) {
		return this.http.get<Page<VendorLot>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<VendorLot>(`/${id}`);
	}

	/** LOT_UPDATE. Trùng (hàng, NCC, số lô) → 409; hàng không thuộc NCC → 422 */
	create(input: CreateVendorLotInput) {
		return this.http.post<VendorLot>("", input);
	}

	/** LOT_UPDATE */
	update(id: string, input: UpdateVendorLotInput) {
		return this.http.patch<VendorLot>(`/${id}`, input);
	}

	/** LOT_UPDATE. Đã dùng cho lô / dòng phiếu → 409 */
	remove(id: string) {
		return this.http.delete<void>(`/${id}`);
	}

	/** LOT_UPDATE. PDF / JPG / PNG / WebP ≤ 20 MB; thay COA cũ */
	uploadCoa(id: string, file: File) {
		const form = new FormData();
		form.append("file", file);
		return this.http.put<VendorLot>(`/${id}/coa`, form);
	}

	/** STOCK_VIEW. Link ký sẵn sống 5 phút */
	downloadCoa(id: string) {
		return this.http.get<DownloadUrl>(`/${id}/coa`);
	}

	/** LOT_UPDATE */
	deleteCoa(id: string) {
		return this.http.delete<VendorLot>(`/${id}/coa`);
	}
}
