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
	/** Cạnh dài tối đa 1600px */
	url: string;
	/** Cạnh dài tối đa 400px */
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
	/** Ảnh chính */
	image: ItemImageUrls | null;
	created_at: string;
	updated_at: string;
};

/**
 * Một đơn vị nhập số lượng được: `1 uom = factor_to_base × đơn vị chính`.
 * `BASE` = đơn vị chính, `STANDARD` = cùng nhóm (theo tỉ lệ), `CONVERSION` = khai báo riêng.
 */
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

/** `GET /items/{id}`: hàng + mọi đơn vị dùng được + ảnh */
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

/**
 * `is_stock_tracked` (mặc định true) và `base_uom_id` không đổi được sau khi tạo.
 * Hàng không quản lý tồn kho: không lô, không kiểm nhập, không có mức tồn / hạn dùng.
 */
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

/** Text `""` = xoá; các trường số `null` = xoá */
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
	/** Bản mới nhất cùng loại (+ cùng NCC) */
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

/** Text `""` = xoá; `vendor_id` / ngày `null` = xoá. Không thay được file (hãy upload bản mới) */
export type UpdateItemDocumentInput = {
	doc_type?: DocType;
	title?: string;
	vendor_id?: string | null;
	version?: string;
	issued_on?: DateString | null;
	expires_on?: DateString | null;
	notes?: string;
};

/** `/items` (ITEM_*). Ảnh, tài liệu, quy đổi dùng quyền ITEM_UPDATE */
export class ItemApi {
	constructor(private readonly http: FetchAPI) {}

	list(query: ItemListQuery) {
		return this.http.get<Page<Item>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<ItemDetail>(`/${id}`);
	}

	/** Đơn vị chính không tồn tại → 422; đang tắt → 409 */
	create(input: CreateItemInput) {
		return this.http.post<Item>("", input);
	}

	update(id: string, input: UpdateItemInput) {
		return this.http.patch<Item>(`/${id}`, input);
	}

	/** Đã được sử dụng → 409 (hãy tắt) */
	remove(id: string) {
		return this.http.delete<void>(`/${id}`);
	}

	// ---- Quy đổi: 1 uom = factor_to_base × đơn vị chính ----
	/** Thêm → 201, sửa → 200. Đơn vị chính / cùng nhóm với đơn vị chính → 422 */
	putConversion(id: string, uomId: string, factorToBase: Decimal) {
		return this.http.put<ItemConversion>(`/${id}/conversions/${uomId}`, {
			factor_to_base: factorToBase,
		});
	}

	deleteConversion(id: string, uomId: string) {
		return this.http.delete<void>(`/${id}/conversions/${uomId}`);
	}

	// ---- Ảnh: JPG / PNG / WebP ≤ 10MB, tối đa 10 ảnh (409) ----
	uploadImage(id: string, file: File) {
		const form = new FormData();
		form.append("file", file);
		return this.http.post<ItemImage>(`/${id}/images`, form);
	}

	setPrimaryImage(id: string, imageId: string) {
		return this.http.put<ItemImage>(`/${id}/images/${imageId}/primary`);
	}

	/** Xoá ảnh chính → ảnh cũ nhất còn lại lên thay */
	deleteImage(id: string, imageId: string) {
		return this.http.delete<void>(`/${id}/images/${imageId}`);
	}

	// ---- Tài liệu: PDF / DOC / DOCX ≤ 20MB, giữ lịch sử phiên bản ----
	/** Theo loại, bản hiện hành trước */
	documents(id: string, query: ItemDocumentListQuery = {}) {
		return this.http.get<ItemDocument[]>(`/${id}/documents`, {
			params: query,
		});
	}

	uploadDocument(id: string, { file, ...fields }: UploadItemDocumentInput) {
		const form = new FormData();
		form.append("file", file);
		for (const [key, value] of Object.entries(fields)) {
			// BE bỏ field rỗng; không gửi luôn cho gọn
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

	/** Chỉ dùng khi upload nhầm (có audit) */
	deleteDocument(id: string, documentId: string) {
		return this.http.delete<void>(`/${id}/documents/${documentId}`);
	}

	/** URL ký sống 5 phút: PDF mở trên trình duyệt, Word tải về */
	downloadDocument(id: string, documentId: string) {
		return this.http.get<{ url: string; expires_at: string }>(
			`/${id}/documents/${documentId}/download`,
		);
	}
}
