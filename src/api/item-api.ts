import type { FetchAPI } from "./api";
import type { DateString, Decimal, Page, PageQuery, UserRef } from "./types";
import type { ItemType, VendorRef } from "./vendor-api";

export type UomDimension = "MASS" | "VOLUME" | "LENGTH" | "COUNT" | "PACK";

export type UomRef = {
	id: string;
	code: string;
	name: string;
	dimension: UomDimension;
	is_active: boolean;
};

export type ItemImageUrls = {
	url: string;
	thumbnail_url: string;
};

export type Item = {
	id: string;
	code: string;
	name: string;
	alias: string | null;
	item_type: ItemType;
	base_uom: UomRef;
	is_lot_managed: boolean;
	requires_qc: boolean;
	is_stock_tracked: boolean;
	min_stock_qty_base: Decimal | null;
	reorder_qty_base: Decimal | null;
	expiry_warning_days: number | null;
	shelf_life_months: number | null;
	is_active: boolean;
	image: ItemImageUrls | null;
	created_at: string;
	updated_at: string;
};

export type ItemUnit = {
	uom: UomRef;
	factor_to_base: Decimal;
	source: "BASE" | "STANDARD" | "CONVERSION";
};

export type ItemImage = ItemImageUrls & {
	id: string;
	width: number;
	height: number;
	is_primary: boolean;
	size: number;
	original_name: string;
	uploaded_by: UserRef;
	created_at: string;
};

export type ItemDetail = Item & {
	units: ItemUnit[];
	images: ItemImage[];
};

export type ItemListQuery = PageQuery & {
	item_type?: ItemType;
	base_uom_id?: string;
	is_lot_managed?: boolean;
	requires_qc?: boolean;
	is_stock_tracked?: boolean;
	is_active?: boolean;
};

export type CreateItemInput = {
	code: string;
	name: string;
	alias?: string;
	item_type: ItemType;
	base_uom_id: string;
	is_lot_managed?: boolean;
	requires_qc?: boolean;
	is_stock_tracked?: boolean;
	min_stock_qty_base?: Decimal;
	reorder_qty_base?: Decimal;
	expiry_warning_days?: number;
	shelf_life_months?: number;
};

export type UpdateItemInput = {
	code?: string;
	name?: string;
	alias?: string;
	item_type?: ItemType;
	is_lot_managed?: boolean;
	requires_qc?: boolean;
	is_active?: boolean;
	min_stock_qty_base?: Decimal | null;
	reorder_qty_base?: Decimal | null;
	expiry_warning_days?: number | null;
	shelf_life_months?: number | null;
};

export type ItemConversion = {
	item_id: string;
	uom: UomRef;
	factor_to_base: Decimal;
	created_at: string;
	updated_at: string;
};

export type DocType =
	| "MSDS"
	| "TDS"
	| "COMPOSITION"
	| "SPECIFICATION"
	| "CERTIFICATE"
	| "OTHER";

export type ItemDocument = {
	id: string;
	doc_type: DocType;
	vendor: VendorRef | null;
	title: string;
	version: string | null;
	issued_on: DateString | null;
	expires_on: DateString | null;
	notes: string | null;
	original_name: string;
	mime_type: string;
	size: number;
	uploaded_by: UserRef;
	is_current: boolean;
	is_expired: boolean;
	created_at: string;
	updated_at: string;
};

export type ItemDocumentListQuery = {
	doc_type?: DocType;
	vendor_id?: string;
	current_only?: boolean;
};

export type UploadItemDocumentInput = {
	file: File;
	doc_type: DocType;
	title?: string;
	vendor_id?: string;
	version?: string;
	issued_on?: DateString;
	expires_on?: DateString;
	notes?: string;
};

export type UpdateItemDocumentInput = {
	doc_type?: DocType;
	title?: string;
	vendor_id?: string | null;
	version?: string;
	issued_on?: DateString | null;
	expires_on?: DateString | null;
	notes?: string;
};

export class ItemApi {
	constructor(private readonly http: FetchAPI) {}

	list(query: ItemListQuery) {
		return this.http.get<Page<Item>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<ItemDetail>(`/${id}`);
	}

	create(input: CreateItemInput) {
		return this.http.post<Item>("", input);
	}

	update(id: string, input: UpdateItemInput) {
		return this.http.patch<Item>(`/${id}`, input);
	}

	remove(id: string) {
		return this.http.delete<void>(`/${id}`);
	}

	putConversion(id: string, uomId: string, factorToBase: Decimal) {
		return this.http.put<ItemConversion>(`/${id}/conversions/${uomId}`, {
			factor_to_base: factorToBase,
		});
	}

	deleteConversion(id: string, uomId: string) {
		return this.http.delete<void>(`/${id}/conversions/${uomId}`);
	}

	uploadImage(id: string, file: File) {
		const form = new FormData();
		form.append("file", file);
		return this.http.post<ItemImage>(`/${id}/images`, form);
	}

	setPrimaryImage(id: string, imageId: string) {
		return this.http.put<ItemImage>(`/${id}/images/${imageId}/primary`);
	}

	deleteImage(id: string, imageId: string) {
		return this.http.delete<void>(`/${id}/images/${imageId}`);
	}

	documents(id: string, query: ItemDocumentListQuery = {}) {
		return this.http.get<ItemDocument[]>(`/${id}/documents`, {
			params: query,
		});
	}

	uploadDocument(id: string, { file, ...fields }: UploadItemDocumentInput) {
		const form = new FormData();
		form.append("file", file);
		for (const [key, value] of Object.entries(fields)) {
			if (value) form.append(key, value);
		}
		return this.http.post<ItemDocument>(`/${id}/documents`, form);
	}

	updateDocument(
		id: string,
		documentId: string,
		input: UpdateItemDocumentInput,
	) {
		return this.http.patch<ItemDocument>(
			`/${id}/documents/${documentId}`,
			input,
		);
	}

	deleteDocument(id: string, documentId: string) {
		return this.http.delete<void>(`/${id}/documents/${documentId}`);
	}

	downloadDocument(id: string, documentId: string) {
		return this.http.get<{ url: string; expires_at: string }>(
			`/${id}/documents/${documentId}/download`,
		);
	}
}
