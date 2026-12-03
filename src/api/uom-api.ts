import type { FetchAPI } from "./api";
import type { UomDimension } from "./item-api";
import type { Decimal, Page, PageQuery } from "./types";

export type Uom = {
	id: string;
	code: string;
	name: string;
	dimension: UomDimension;
	/** Số đơn vị mốc (g / mL / mm / cái) trong 1 đơn vị này. PACK: null */
	ratio_to_anchor: Decimal | null;
	/** Đơn vị chuẩn do hệ thống tạo: chỉ đổi được tên và bật/tắt */
	is_system: boolean;
	is_active: boolean;
	created_at: string;
	updated_at: string;
};

/** Sort: `code` | `name` | `dimension` | `created_at` | `updated_at` (mặc định `code:asc`) */
export type UomListQuery = PageQuery & {
	dimension?: UomDimension;
	is_system?: boolean;
	is_active?: boolean;
};

/** `ratio_to_anchor` bắt buộc với mọi nhóm trừ PACK; PACK thì không được gửi */
export type CreateUomInput = {
	code: string;
	name: string;
	dimension: UomDimension;
	ratio_to_anchor?: Decimal;
};

/** Không đổi được nhóm / tỉ lệ sau khi tạo; đổi mã đơn vị chuẩn → 409 */
export type UpdateUomInput = {
	code?: string;
	name?: string;
	is_active?: boolean;
};

/** `/uoms` (ITEM_*) */
export class UomApi {
	constructor(private readonly http: FetchAPI) {}

	list(query: UomListQuery) {
		return this.http.get<Page<Uom>>("", { params: query });
	}
	get(id: string) {
		return this.http.get<Uom>(`/${id}`);
	}
	create(input: CreateUomInput) {
		return this.http.post<Uom>("", input);
	}
	update(id: string, input: UpdateUomInput) {
		return this.http.patch<Uom>(`/${id}`, input);
	}
	/** Đơn vị chuẩn / đang được hàng hoá dùng → 409 (hãy tắt) */
	remove(id: string) {
		return this.http.delete<void>(`/${id}`);
	}
}
