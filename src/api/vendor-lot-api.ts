import type { FetchAPI } from "./api";
import type {
	DownloadUrl,
	FileInfo,
	ItemRef,
	PartialDate,
	VendorRef,
} from "./stock-types";
import type { Page, PageQuery } from "./types";

export type VendorLot = {
	id: string;
	item: ItemRef;
	vendor: VendorRef | null;
	vendor_lot_code: string;
	coa_name: string | null;
	manufacturer: string | null;
	origin: string | null;
	mfg_date: PartialDate | null;
	expiry_date: PartialDate | null;
	is_expired: boolean;
	coa: FileInfo | null;
	notes: string | null;
	lot_count: number;
	created_at: string;
	updated_at: string;
};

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
	coa_name?: string | null;
	manufacturer?: string | null;
	origin?: string | null;
	mfg_date?: PartialDate | null;
	expiry_date?: PartialDate | null;
	notes?: string | null;
};

export type UpdateVendorLotInput = {
	vendor_lot_code?: string;
	coa_name?: string;
	manufacturer?: string;
	origin?: string;
	mfg_date?: PartialDate | null;
	expiry_date?: PartialDate | null;
	notes?: string;
};

export class VendorLotApi {
	constructor(private readonly http: FetchAPI) {}

	list(query: VendorLotListQuery) {
		return this.http.get<Page<VendorLot>>("", { params: query });
	}

	coaNameSuggestion(itemId: string, vendorId?: string) {
		return this.http.get<{ coa_name: string | null }>("/coa-name-suggestion", {
			params: { item_id: itemId, vendor_id: vendorId },
		});
	}

	get(id: string) {
		return this.http.get<VendorLot>(`/${id}`);
	}

	create(input: CreateVendorLotInput) {
		return this.http.post<VendorLot>("", input);
	}

	update(id: string, input: UpdateVendorLotInput) {
		return this.http.patch<VendorLot>(`/${id}`, input);
	}

	remove(id: string) {
		return this.http.delete<void>(`/${id}`);
	}

	uploadCoa(id: string, file: File) {
		const form = new FormData();
		form.append("file", file);
		return this.http.put<VendorLot>(`/${id}/coa`, form);
	}

	downloadCoa(id: string) {
		return this.http.get<DownloadUrl>(`/${id}/coa`);
	}

	deleteCoa(id: string) {
		return this.http.delete<VendorLot>(`/${id}/coa`);
	}
}
