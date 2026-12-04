import type { FetchAPI } from "./api";
import type {
	Currency,
	DateString,
	Decimal,
	Page,
	PageQuery,
	UserRef,
} from "./types";
import type { ItemRef, VendorRef } from "./vendor-api";

/**
 * DRAFT → (confirm) CONFIRMED → PARTIALLY_RECEIVED → RECEIVED (module nhập kho cập nhật).
 * DRAFT / CONFIRMED chưa nhận hàng → CANCELLED.
 */
export type PoStatus =
	| "DRAFT"
	| "CONFIRMED"
	| "PARTIALLY_RECEIVED"
	| "RECEIVED"
	| "CANCELLED";

/** Trạng thái phiếu kho (nhập / xuất / chuyển...) */
import type { StockDocStatus } from "./stock-types";

export type { StockDocStatus };

/** Phần đầu phiếu (danh sách + phần trên của chi tiết). Tiền theo `currency` của phiếu */
export type PurchaseOrder = {
	id: string;
	po_number: string;
	vendor: VendorRef;
	status: PoStatus;
	order_date: DateString;
	expected_delivery_date: DateString | null;
	currency: Currency;
	/** VND luôn là 1 */
	exchange_rate: Decimal;
	subtotal: Decimal;
	shipping_fee: Decimal;
	tax_amount: Decimal;
	discount_amount: Decimal;
	total_amount: Decimal;
	total_amount_vnd: Decimal;
	notes: string | null;
	created_by: UserRef;
	confirmed_by: UserRef | null;
	confirmed_at: string | null;
	cancelled_by: UserRef | null;
	cancelled_at: string | null;
	cancel_reason: string | null;
	created_at: string;
	updated_at: string;
};

export type PurchaseOrderLine = {
	id: string;
	line_no: number;
	item: ItemRef;
	/** Đơn vị đặt mua; mã / tên là bản chụp lúc ghi */
	uom_id: string;
	uom_code: string;
	uom_name: string;
	/** 1 đơn vị đặt mua = `conversion_factor` đơn vị chính */
	conversion_factor: Decimal;
	ordered_qty: Decimal;
	ordered_qty_base: Decimal;
	unit_price: Decimal;
	unit_price_base: Decimal;
	vat_rate_pct: Decimal;
	line_amount: Decimal;
	line_vat_amount: Decimal;
	line_amount_with_vat: Decimal;
	/** Theo đơn vị chính (`item.base_uom_code`) */
	received_qty: Decimal;
	notes: string | null;
	created_at: string;
	updated_at: string;
};

/** Phiếu nhập kho có dòng của PO (mọi trạng thái) */
export type PoReceipt = {
	id: string;
	gr_number: string;
	status: StockDocStatus;
	received_at: string;
	posted_at: string | null;
};

export type PurchaseOrderDetail = PurchaseOrder & {
	lines: PurchaseOrderLine[];
	receipts: PoReceipt[];
};

/**
 * `q` tìm trong số phiếu, mã và tên NCC.
 * Sort: `status` | `vendor_code` | `po_number` | `order_date` | `expected_delivery_date` |
 * `total_amount_vnd` | `created_at` | `updated_at` (mặc định `order_date:desc,po_number:desc`).
 */
export type PurchaseOrderListQuery = PageQuery & {
	vendor_id?: string;
	status?: PoStatus;
	item_id?: string;
	/** Tính cả 2 đầu */
	order_date_from?: DateString;
	order_date_to?: DateString;
};

/**
 * `uom_id`: đơn vị chính, đơn vị cùng nhóm hoặc đơn vị đã khai báo quy đổi của hàng.
 * Hàng phải nằm trong danh sách hàng của NCC. `vat_rate_pct` vắng mặt → 0.
 */
export type PoLineInput = {
	item_id: string;
	uom_id: string;
	ordered_qty: Decimal;
	unit_price: Decimal;
	vat_rate_pct?: Decimal;
	notes?: string;
};

/** Không đổi được hàng của dòng (xoá rồi thêm lại). Đổi `uom_id` → BE lấy lại hệ số */
export type UpdatePoLineInput = Partial<Omit<PoLineInput, "item_id">>;

/**
 * `order_date` vắng mặt → hôm nay; `currency` vắng mặt → VND.
 * USD bắt buộc `exchange_rate`; VND không gửi (hoặc gửi 1).
 */
export type CreatePurchaseOrderInput = {
	vendor_id: string;
	order_date?: DateString;
	expected_delivery_date?: DateString;
	currency?: Currency;
	exchange_rate?: Decimal;
	shipping_fee?: Decimal;
	discount_amount?: Decimal;
	notes?: string;
	lines?: PoLineInput[];
};

/**
 * Nháp: sửa được mọi trường. Đã xác nhận / nhận một phần: chỉ `expected_delivery_date`
 * (`null` = xoá) và `notes` (`""` = xoá). Đổi sang USD phải kèm `exchange_rate`.
 */
export type UpdatePurchaseOrderInput = Partial<
	Omit<CreatePurchaseOrderInput, "lines" | "expected_delivery_date">
> & {
	expected_delivery_date?: DateString | null;
};

/** `/purchase-orders` (PURCHASE_ORDER_*). Thao tác ghi trả về chi tiết phiếu mới nhất */
export class PurchaseOrderApi {
	constructor(private readonly http: FetchAPI) {}

	list(query: PurchaseOrderListQuery) {
		// Path rỗng: BE không khớp `/purchase-orders/` (404)
		return this.http.get<Page<PurchaseOrder>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<PurchaseOrderDetail>(`/${id}`);
	}

	/** PURCHASE_ORDER_CREATE. NCC đang tắt → 409; dòng sai → 422 liệt kê từng dòng */
	create(input: CreatePurchaseOrderInput) {
		return this.http.post<PurchaseOrderDetail>("", input);
	}

	/** PURCHASE_ORDER_UPDATE */
	update(id: string, input: UpdatePurchaseOrderInput) {
		return this.http.patch<PurchaseOrderDetail>(`/${id}`, input);
	}

	/** PURCHASE_ORDER_DELETE. Chỉ phiếu nháp; đã xác nhận → 409 (hãy huỷ) */
	remove(id: string) {
		return this.http.delete<void>(`/${id}`);
	}

	/** PURCHASE_ORDER_UPDATE. Chỉ phiếu nháp */
	addLine(id: string, input: PoLineInput) {
		return this.http.post<PurchaseOrderDetail>(`/${id}/lines`, input);
	}

	updateLine(id: string, lineId: string, input: UpdatePoLineInput) {
		return this.http.patch<PurchaseOrderDetail>(
			`/${id}/lines/${lineId}`,
			input,
		);
	}

	removeLine(id: string, lineId: string) {
		return this.http.delete<void>(`/${id}/lines/${lineId}`);
	}

	/** PURCHASE_ORDER_CONFIRM. DRAFT → CONFIRMED; phiếu chưa có dòng → 422 */
	confirm(id: string) {
		return this.http.post<PurchaseOrderDetail>(`/${id}/confirm`);
	}

	/** PURCHASE_ORDER_CONFIRM. Nháp / đã xác nhận chưa nhận hàng → CANCELLED; đã nhận → 409 */
	cancel(id: string, reason: string) {
		return this.http.post<PurchaseOrderDetail>(`/${id}/cancel`, { reason });
	}
}
