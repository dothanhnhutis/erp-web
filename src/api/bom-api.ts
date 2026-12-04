import type { FetchAPI } from "./api";
import type { ProductionType } from "./production-order-api";
import type { DateString, Decimal, ItemRef, UserRef } from "./stock-types";
import type { Page, PageQuery } from "./types";

// Công thức sản xuất (`/boms`). Pha chế: chia pha, mỗi dòng gắn một pha; chiết rót: không pha.
// Nội dung (pha + dòng) luôn gửi cả khối: khi tạo và `PUT /{id}/content`.

/** DRAFT (có thể đã gửi duyệt) → ACTIVE (đã duyệt) → OBSOLETE */
export type BomStatus = "DRAFT" | "ACTIVE" | "OBSOLETE";

export type Bom = {
	id: string;
	item: ItemRef;
	production_type: ProductionType;
	version: number;
	/** Lượng quy chiếu (vd công thức cho 100 kg) */
	output_qty: Decimal;
	uom_id: string;
	uom_code: string;
	uom_name: string;
	conversion_factor: Decimal;
	output_qty_base: Decimal;
	/** Hiệu suất (0, 1] */
	yield_rate: Decimal;
	status: BomStatus;
	/** Nháp đã gửi duyệt */
	submitted: boolean;
	effective_from: DateString;
	/** Hiệu lực tới trước ngày này; null = không hạn */
	effective_to: DateString | null;
	notes: string | null;
	line_count: number;
	created_by: UserRef;
	submitted_by: UserRef | null;
	submitted_at: string | null;
	approved_by: UserRef | null;
	approved_at: string | null;
	/** Lý do trả lại gần nhất */
	review_notes: string | null;
	obsoleted_by: UserRef | null;
	obsoleted_at: string | null;
	created_at: string;
	updated_at: string;
};

export type BomPhase = {
	id: string;
	seq: number;
	code: string;
	name: string;
	instructions: string | null;
};

export type BomLine = {
	id: string;
	line_no: number;
	phase_code: string | null;
	component: ItemRef;
	/** false = hàng không quản lý tồn (nước RO): không giữ / xuất kho */
	is_stock_tracked: boolean;
	uom_id: string;
	uom_code: string;
	uom_name: string;
	conversion_factor: Decimal;
	qty: Decimal;
	qty_base: Decimal;
	/** Hao hụt [0, 1) */
	scrap_rate: Decimal;
	notes: string | null;
};

/** Pha theo thứ tự thực hiện; dòng theo pha rồi số dòng */
export type BomDetail = Bom & {
	phases: BomPhase[];
	lines: BomLine[];
};

/**
 * `q` tìm mã / tên hàng ra, ghi chú. Sort: `item_code` | `status` | `version` | `effective_from` |
 * `created_at` | `updated_at`; vắng = `item_code:asc,version:desc`.
 */
export type BomListQuery = PageQuery & {
	item_id?: string;
	/** Công thức có dùng hàng này làm thành phần */
	component_item_id?: string;
	production_type?: ProductionType;
	status?: BomStatus;
	/** true = nháp đã gửi duyệt, false = nháp chưa gửi */
	submitted?: boolean;
	/** Công thức đang dùng có hiệu lực tại ngày này */
	effective_on?: DateString;
};

/** Mã A, B, C… (chữ hoa, số, `. _ -`, tối đa 10 ký tự), duy nhất trong công thức */
export type BomPhaseInput = {
	code: string;
	name: string;
	instructions?: string | null;
};

/** `qty` theo `uom_id` (vắng → đơn vị chính) cho lượng quy chiếu; `scrap_rate` [0, 1) */
export type BomLineInput = {
	phase_code?: string | null;
	component_item_id: string;
	uom_id?: string;
	qty: Decimal;
	scrap_rate?: Decimal;
	notes?: string | null;
};

/** Tối đa 50 pha, 500 dòng */
export type BomContentInput = {
	phases: BomPhaseInput[];
	lines: BomLineInput[];
};

/** Version tự cấp. `yield_rate` mặc định 1 */
export type CreateBomInput = BomContentInput & {
	item_id: string;
	production_type: ProductionType;
	output_qty: Decimal;
	uom_id?: string;
	yield_rate?: Decimal;
	effective_from: DateString;
	effective_to?: DateString | null;
	notes?: string | null;
};

/** Chỉ nháp; không đổi hàng ra / loại sản xuất. `effective_to: null` = không hạn, `notes: ""` = xoá */
export type UpdateBomInput = {
	output_qty?: Decimal;
	uom_id?: string;
	yield_rate?: Decimal;
	effective_from?: DateString;
	effective_to?: DateString | null;
	notes?: string;
};

export class BomApi {
	constructor(private readonly http: FetchAPI) {}

	/** BOM_VIEW */
	list(query: BomListQuery) {
		return this.http.get<Page<Bom>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<BomDetail>(`/${id}`);
	}

	/** BOM_CREATE */
	create(input: CreateBomInput) {
		return this.http.post<BomDetail>("", input);
	}

	/** BOM_UPDATE, chỉ nháp chưa gửi duyệt */
	update(id: string, input: UpdateBomInput) {
		return this.http.patch<BomDetail>(`/${id}`, input);
	}

	/** BOM_UPDATE: thay toàn bộ pha + dòng */
	replaceContent(id: string, input: BomContentInput) {
		return this.http.put<BomDetail>(`/${id}/content`, input);
	}

	/** BOM_DELETE, chỉ nháp */
	remove(id: string) {
		return this.http.delete<void>(`/${id}`);
	}

	/** BOM_UPDATE */
	submit(id: string) {
		return this.http.post<BomDetail>(`/${id}/submit`);
	}

	/** BOM_APPROVE; người duyệt phải khác người lập */
	approve(id: string) {
		return this.http.post<BomDetail>(`/${id}/approve`);
	}

	/** BOM_APPROVE: trả về nháp, lý do lưu vào `review_notes` */
	reject(id: string, reason: string) {
		return this.http.post<BomDetail>(`/${id}/reject`, { reason });
	}

	/** BOM_APPROVE, chỉ công thức đang dùng */
	obsolete(id: string) {
		return this.http.post<BomDetail>(`/${id}/obsolete`);
	}

	/** BOM_CREATE: chép sang version mới (nháp) */
	copy(id: string, effectiveFrom: DateString) {
		return this.http.post<BomDetail>(`/${id}/copy`, {
			effective_from: effectiveFrom,
		});
	}
}
