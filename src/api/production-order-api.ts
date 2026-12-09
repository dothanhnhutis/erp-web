import type { FetchAPI } from "./api";
import type { BomStatus } from "./bom-api";
import type {
	DateString,
	ItemRef,
	LotSummary,
	StockBin,
	StockDocStatus,
	UserRef,
} from "./stock-types";
import type { Decimal, Page, PageQuery } from "./types";

// Lệnh sản xuất (`/production-orders`). Số lượng `*_qty_base` theo đơn vị chính của hàng.

/** Pha chế (chia pha) | chiết rót – đóng gói (không pha) */
export type ProductionType = "COMPOUNDING" | "PACKAGING";

/** DRAFT → RELEASED (phát, giữ hàng) → IN_PROGRESS (đã xuất NVL) → COMPLETED; hoặc CANCELLED */
export type ProductionOrderStatus =
	| "DRAFT"
	| "RELEASED"
	| "IN_PROGRESS"
	| "COMPLETED"
	| "CANCELLED";

export type ReservationStatus = "ACTIVE" | "CONSUMED" | "RELEASED";

export type ProductionOrder = {
	id: string;
	order_number: string;
	production_type: ProductionType;
	item: ItemRef;
	bom_id: string;
	bom_version: number;
	bom_status: BomStatus;
	/** Số lô ra (mã lô thành phẩm khi hoàn thành) */
	batch_no: string;
	/** Số lô thị trường (in trên bao bì; nhiều mẻ dùng chung) */
	market_lot_code: string | null;
	planned_qty: Decimal;
	uom_id: string;
	uom_code: string;
	uom_name: string;
	conversion_factor: Decimal;
	planned_qty_base: Decimal;
	planned_start: DateString;
	planned_end: DateString;
	status: ProductionOrderStatus;
	notes: string | null;
	produced_qty_base: Decimal | null;
	created_by: UserRef;
	released_by: UserRef | null;
	released_at: string | null;
	completed_by: UserRef | null;
	completed_at: string | null;
	cancelled_by: UserRef | null;
	cancelled_at: string | null;
	cancel_reason: string | null;
	created_at: string;
	updated_at: string;
};

export type OrderPhase = {
	id: string;
	seq: number;
	code: string;
	name: string;
	instructions: string | null;
};

/** Dòng định mức của lệnh (chụp từ công thức lúc phát) */
export type OrderMaterial = {
	id: string;
	line_no: number;
	phase_code: string | null;
	item: ItemRef;
	is_stock_tracked: boolean;
	is_lot_managed: boolean;
	/** Định mức cho lượng lệnh, chưa tính hao hụt */
	standard_qty_base: Decimal;
	scrap_rate: Decimal;
	/** Lượng cần xuất (đã tính hiệu suất + hao hụt) */
	required_qty_base: Decimal;
	issued_qty_base: Decimal;
	returned_qty_base: Decimal;
	/** Đã xuất − đã trả */
	net_issued_qty_base: Decimal;
	/** Còn phải xuất */
	remaining_qty_base: Decimal;
	used_qty_base: Decimal | null;
	damaged_qty_base: Decimal | null;
	variance_notes: string | null;
};

export type Reservation = {
	id: string;
	item: ItemRef;
	lot: LotSummary;
	bin: StockBin;
	qty_base: Decimal;
	status: ReservationStatus;
	created_by: UserRef;
	created_at: string;
	updated_at: string;
};

/** Phiếu xuất kho (loại sản xuất) của lệnh */
export type OrderIssue = {
	id: string;
	issue_number: string;
	status: StockDocStatus;
	issued_at: string;
	line_count: number;
};

export type ProductionReturnLine = {
	id: string;
	line_no: number;
	material_id: string;
	item: ItemRef;
	lot: LotSummary;
	bin: StockBin;
	uom_id: string;
	uom_code: string;
	uom_name: string;
	conversion_factor: Decimal;
	qty: Decimal;
	qty_base: Decimal;
	notes: string | null;
};

/** Phiếu trả vật tư thừa (ghi sổ ngay khi lập) */
export type ProductionReturn = {
	id: string;
	return_number: string;
	returned_at: string;
	status: StockDocStatus;
	notes: string | null;
	created_by: UserRef;
	cancelled_by: UserRef | null;
	cancelled_at: string | null;
	cancel_reason: string | null;
	created_at: string;
	lines: ProductionReturnLine[];
};

/** Phiếu nhập lô ra khi hoàn thành */
export type ProductionReceipt = {
	id: string;
	receipt_number: string;
	lot: LotSummary;
	mfg_date: DateString | null;
	bin: StockBin;
	uom_id: string;
	uom_code: string;
	uom_name: string;
	conversion_factor: Decimal;
	qty: Decimal;
	qty_base: Decimal;
	unit_cost_vnd: Decimal;
	received_at: string;
	notes: string | null;
	created_by: UserRef;
	created_at: string;
};

export type ProductionOrderDetail = ProductionOrder & {
	phases: OrderPhase[];
	materials: OrderMaterial[];
	reservations: Reservation[];
	issues: OrderIssue[];
	returns: ProductionReturn[];
	receipt: ProductionReceipt | null;
};

/** Tình hình nguyên vật liệu theo hàng */
export type MaterialShortage = {
	item: ItemRef;
	is_lot_managed: boolean;
	required_qty_base: Decimal;
	issued_qty_base: Decimal;
	reserved_qty_base: Decimal;
	/** Tồn còn dùng được chưa ai giữ (đã duyệt, còn hạn tới hết kế hoạch, vị trí bảo quản) */
	available_qty_base: Decimal;
	/** Thiếu thật (hàng theo lô: đã trừ tồn còn dùng được — chỉ cần chọn lô để giữ) */
	short_qty_base: Decimal;
};

/** Kết quả phát lệnh / giữ thêm */
export type ReserveResult = ProductionOrderDetail & {
	shortages: MaterialShortage[];
};

/**
 * `q` tìm số lệnh, số lô ra, mã / tên hàng, ghi chú. Sort: `status` | `order_number` |
 * `planned_start` | `created_at` | `updated_at`; vắng = `planned_start:desc,order_number:desc`.
 */
export type ProductionOrderListQuery = PageQuery & {
	status?: ProductionOrderStatus;
	production_type?: ProductionType;
	item_id?: string;
	bom_id?: string;
	/** Lệnh có dòng định mức dùng hàng này */
	material_item_id?: string;
	planned_from?: DateString;
	planned_to?: DateString;
};

/** Đúng một trong `bom_id` / `item_id`. `batch_no` vắng → hệ thống cấp `LOTyymm-nnnn` */
export type CreateProductionOrderInput = {
	bom_id?: string;
	item_id?: string;
	batch_no?: string;
	market_lot_code?: string | null;
	planned_qty: Decimal;
	uom_id?: string;
	planned_start: DateString;
	planned_end: DateString;
	notes?: string | null;
};

/** Nháp: mọi trường. Đã phát / đang SX: chỉ `market_lot_code` (chuỗi rỗng = xoá) */
export type UpdateProductionOrderInput = {
	bom_id?: string;
	batch_no?: string;
	market_lot_code?: string;
	planned_qty?: Decimal;
	uom_id?: string;
	planned_start?: DateString;
	planned_end?: DateString;
	notes?: string;
};

/** Giữ đúng (lô, vị trí) này, đơn vị chính */
export type ReservationInput = {
	lot_id: string;
	storage_bin_id: string;
	qty_base: Decimal;
};

export type ReturnLineInput = {
	material_id?: string;
	lot_id: string;
	storage_bin_id: string;
	uom_id?: string;
	qty: Decimal;
	notes?: string | null;
};

export type CreateReturnInput = {
	/** Vắng → hiện tại; không được sau hiện tại */
	returned_at?: string;
	notes?: string | null;
	lines: ReturnLineInput[];
};

export type MaterialUsageInput = {
	material_id: string;
	used_qty_base?: Decimal;
	damaged_qty_base?: Decimal;
	notes?: string | null;
};

/** Chiết rót: mọi dòng bao bì phải khai `used_qty_base` + `damaged_qty_base` */
export type CompleteOrderInput = {
	produced_qty: Decimal;
	uom_id?: string;
	storage_bin_id: string;
	/** Vắng → hiện tại */
	completed_at?: string;
	/** Vắng → ngày nhập kho */
	mfg_date?: DateString;
	/** Vắng → NSX + hạn dùng của hàng (chiết rót: không quá HSD bán thành phẩm) */
	expiry_date?: DateString;
	/** Vắng → số của lệnh */
	market_lot_code?: string;
	package_count?: number;
	materials: MaterialUsageInput[];
	notes?: string | null;
};

/** Giá trị điền sẵn cho hộp thoại hoàn thành */
export type CompletionDefaults = {
	production_type: ProductionType;
	/** Hạn dùng (tháng) của hàng; null = hàng chưa khai */
	shelf_life_months: number | null;
	/** HSD sớm nhất của các lô bán thành phẩm đã xuất cho lệnh (chiết rót không được vượt) */
	bulk_expiry_min: DateString | null;
	mfg_date: DateString;
	expiry_date: DateString | null;
	market_lot_code: string | null;
};

export class ProductionOrderApi {
	constructor(private readonly http: FetchAPI) {}

	/** PRODUCTION_ORDER_VIEW */
	list(query: ProductionOrderListQuery) {
		return this.http.get<Page<ProductionOrder>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<ProductionOrderDetail>(`/${id}`);
	}

	/** Thiếu hụt nguyên vật liệu theo hàng */
	materials(id: string) {
		return this.http.get<MaterialShortage[]>(`/${id}/materials`);
	}

	/** PRODUCTION_ORDER_CREATE */
	create(input: CreateProductionOrderInput) {
		return this.http.post<ProductionOrderDetail>("", input);
	}

	/** PRODUCTION_ORDER_UPDATE, chỉ nháp */
	update(id: string, input: UpdateProductionOrderInput) {
		return this.http.patch<ProductionOrderDetail>(`/${id}`, input);
	}

	/** PRODUCTION_ORDER_DELETE, chỉ nháp */
	remove(id: string) {
		return this.http.delete<void>(`/${id}`);
	}

	/** PRODUCTION_ORDER_RELEASE: chụp định mức + giữ hàng (hàng không theo lô: FEFO) */
	release(id: string, reservations: ReservationInput[] = []) {
		return this.http.post<ReserveResult>(`/${id}/release`, { reservations });
	}

	/** PRODUCTION_ORDER_RELEASE: giữ thêm (lệnh đã phát / đang SX) */
	reserve(id: string, reservations: ReservationInput[] = []) {
		return this.http.post<ReserveResult>(`/${id}/reservations`, {
			reservations,
		});
	}

	/** PRODUCTION_ORDER_RELEASE: nhả một dòng đang giữ */
	unreserve(id: string, reservationId: string) {
		return this.http.delete<ProductionOrderDetail>(
			`/${id}/reservations/${reservationId}`,
		);
	}

	/** PRODUCTION_ORDER_UPDATE: lập + ghi sổ phiếu trả vật tư */
	createReturn(id: string, input: CreateReturnInput) {
		return this.http.post<ProductionOrderDetail>(`/${id}/returns`, input);
	}

	/** PRODUCTION_ORDER_UPDATE */
	cancelReturn(id: string, returnId: string, reason: string) {
		return this.http.post<ProductionOrderDetail>(
			`/${id}/returns/${returnId}/cancel`,
			{ reason },
		);
	}

	/** PRODUCTION_ORDER_COMPLETE: HSD tính sẵn theo NSX (vắng → hôm nay) */
	completionDefaults(id: string, mfgDate?: DateString) {
		return this.http.get<CompletionDefaults>(`/${id}/completion-defaults`, {
			params: { mfg_date: mfgDate },
		});
	}

	/** PRODUCTION_ORDER_COMPLETE: nhập lô ra (mã = số lô ra) */
	complete(id: string, input: CompleteOrderInput) {
		return this.http.post<ProductionOrderDetail>(`/${id}/complete`, input);
	}

	/** PRODUCTION_ORDER_RELEASE: lệnh đã phát / đang SX (phải trả hết NVL đã xuất trước) */
	cancel(id: string, reason: string) {
		return this.http.post<ProductionOrderDetail>(`/${id}/cancel`, {
			reason,
		});
	}
}
