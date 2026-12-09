import type { FetchAPI } from "./api";
import type {
	DownloadUrl,
	FileInfo,
	ItemRef,
	LotStatus,
	NewVendorLotInput,
	StockBin,
	StockDocStatus,
	UserRef,
	VendorLotRef,
	VendorRef,
} from "./stock-types";
import type { Currency, DateString, Decimal, Page, PageQuery } from "./types";

export type GrSourceType = "PURCHASE_ORDER" | "DIRECT";

/** Phiếu nhập kho (danh sách + phần đầu chi tiết). Tiền theo `currency` của phiếu */
export type GoodsReceipt = {
	id: string;
	/** vd `GR2611-0001` */
	gr_number: string;
	source_type: GrSourceType;
	vendor: VendorRef | null;
	seller_name: string | null;
	invoice_no: string | null;
	invoice_date: DateString | null;
	invoice_file: FileInfo | null;
	delivery_note_no: string | null;
	received_at: string;
	/** Người lập phiếu */
	received_by: UserRef;
	status: StockDocStatus;
	currency: Currency;
	exchange_rate: Decimal;
	extra_cost: Decimal;
	extra_cost_notes: string | null;
	notes: string | null;
	line_count: number;
	/** Tổng thành tiền các dòng (theo loại tiền của phiếu) */
	goods_amount: Decimal;
	/** (tiền hàng + chi phí thêm) × tỉ giá */
	total_amount_vnd: Decimal;
	po_numbers: string[];
	posted_by: UserRef | null;
	posted_at: string | null;
	cancelled_by: UserRef | null;
	cancelled_at: string | null;
	cancel_reason: string | null;
	created_at: string;
	updated_at: string;
};

export type GrPoLineRef = {
	id: string;
	po_id: string;
	po_number: string;
	line_no: number;
	ordered_qty: Decimal;
	ordered_qty_base: Decimal;
	/** Đã nhận (chỉ tính phiếu đã ghi sổ), đơn vị cơ sở */
	received_qty_base: Decimal;
};

export type GoodsReceiptLine = {
	id: string;
	line_no: number;
	po_line: GrPoLineRef | null;
	item: ItemRef;
	requires_qc: boolean;
	uom_id: string;
	uom_code: string;
	uom_name: string;
	conversion_factor: Decimal;
	/** SL thực nhận khi kiểm lại: vào tồn / lô / số thùng */
	received_qty: Decimal;
	received_qty_base: Decimal;
	/** SL theo hoá đơn: thành tiền, PO, hoá đơn NCC */
	invoice_qty: Decimal;
	invoice_qty_base: Decimal;
	/** Thực nhận − hoá đơn (> 0 dư, < 0 hụt) */
	diff_qty: Decimal;
	bin: StockBin;
	vendor_lot: VendorLotRef | null;
	/** Đơn giá theo loại tiền của phiếu / 1 đơn vị */
	unit_cost: Decimal;
	/** SL hoá đơn × đơn giá */
	line_amount: Decimal;
	/** Phần chi phí thêm phân bổ cho dòng (có khi ghi sổ) */
	allocated_cost: Decimal;
	package_count: number | null;
	/** Lô tạo ra khi ghi sổ */
	lot: {
		id: string;
		lot_code: string;
		status: LotStatus;
		unit_cost_vnd: Decimal;
	} | null;
	notes: string | null;
	created_at: string;
	updated_at: string;
};

export type GoodsReceiptDetail = GoodsReceipt & { lines: GoodsReceiptLine[] };

/** Sort: `gr_number` | `received_at` | `vendor_code` | `status` | `created_at` | `updated_at` */
export type GoodsReceiptListQuery = PageQuery & {
	status?: StockDocStatus;
	source_type?: GrSourceType;
	vendor_id?: string;
	po_id?: string;
	item_id?: string;
	date_from?: DateString;
	date_to?: DateString;
};

/**
 * Dòng nhập: theo PO chỉ gửi `po_line_id`; mua trực tiếp gửi `item_id` + `uom_id` + `unit_cost`.
 * Lô NCC: `vendor_lot_id` (có sẵn) HOẶC `new_vendor_lot` (khai báo mới), không gửi cả hai.
 */
export type GrLineInput = {
	po_line_id?: string;
	item_id?: string;
	uom_id?: string;
	/** SL thực nhận */
	received_qty: Decimal;
	/** SL theo hoá đơn; vắng = bằng SL thực nhận */
	invoice_qty?: Decimal;
	storage_bin_id: string;
	vendor_lot_id?: string;
	new_vendor_lot?: NewVendorLotInput;
	unit_cost?: Decimal;
	package_count?: number;
	notes?: string | null;
};

/** Không đổi được dòng PO / hàng. `vendor_lot_id: null` = gỡ lô NCC */
export type UpdateGrLineInput = {
	storage_bin_id?: string;
	/** Chỉ dòng mua trực tiếp */
	uom_id?: string;
	received_qty?: Decimal;
	invoice_qty?: Decimal;
	vendor_lot_id?: string | null;
	new_vendor_lot?: NewVendorLotInput;
	unit_cost?: Decimal;
	package_count?: number | null;
	notes?: string;
};

export type CreateGoodsReceiptInput = {
	source_type: GrSourceType;
	vendor_id?: string;
	seller_name?: string | null;
	/** Điền sẵn dòng từ các PO (cần `location_id`, không gửi kèm `lines`) */
	po_ids?: string[];
	location_id?: string;
	/** Vị trí tạm trữ nhận mặc định, tối đa một mỗi loại khu (thiếu → vị trí đầu tiên của khu) */
	receiving_bin_ids?: string[];
	currency?: Currency;
	exchange_rate?: Decimal;
	invoice_no?: string | null;
	invoice_date?: DateString;
	delivery_note_no?: string | null;
	/** ISO datetime; trống = bây giờ */
	received_at?: string;
	extra_cost?: Decimal;
	extra_cost_notes?: string | null;
	notes?: string | null;
	lines?: GrLineInput[];
};

/**
 * Nháp: sửa được mọi trường. Đã ghi sổ: chỉ `invoice_no`, `invoice_date`,
 * `delivery_note_no`, `notes`. Text `""` = xoá; `invoice_date: null` = xoá.
 */
export type UpdateGoodsReceiptInput = {
	seller_name?: string;
	invoice_no?: string;
	invoice_date?: DateString | null;
	delivery_note_no?: string;
	received_at?: string;
	currency?: Currency;
	exchange_rate?: Decimal;
	extra_cost?: Decimal;
	extra_cost_notes?: string;
	notes?: string;
};

export class GoodsReceiptApi {
	constructor(private readonly http: FetchAPI) {}

	/** GOODS_RECEIPT_VIEW */
	list(query: GoodsReceiptListQuery) {
		return this.http.get<Page<GoodsReceipt>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<GoodsReceiptDetail>(`/${id}`);
	}

	/** GOODS_RECEIPT_CREATE. PO đã nhận đủ → 409; dòng sai → 422 liệt kê từng dòng */
	create(input: CreateGoodsReceiptInput) {
		return this.http.post<GoodsReceiptDetail>("", input);
	}

	/** GOODS_RECEIPT_UPDATE */
	update(id: string, input: UpdateGoodsReceiptInput) {
		return this.http.patch<GoodsReceiptDetail>(`/${id}`, input);
	}

	/** GOODS_RECEIPT_DELETE. Chỉ phiếu nháp */
	remove(id: string) {
		return this.http.delete<void>(`/${id}`);
	}

	addLine(id: string, input: GrLineInput) {
		return this.http.post<GoodsReceiptDetail>(`/${id}/lines`, input);
	}

	updateLine(id: string, lineId: string, input: UpdateGrLineInput) {
		return this.http.patch<GoodsReceiptDetail>(`/${id}/lines/${lineId}`, input);
	}

	removeLine(id: string, lineId: string) {
		return this.http.delete<void>(`/${id}/lines/${lineId}`);
	}

	/** GOODS_RECEIPT_POST. Mua trực tiếp thiếu số / ngày hoá đơn → 422 */
	post(id: string) {
		return this.http.post<GoodsReceiptDetail>(`/${id}/post`);
	}

	/** GOODS_RECEIPT_POST. Đã lập hoá đơn NCC / hàng đã xuất bớt → 409 */
	cancel(id: string, reason: string) {
		return this.http.post<GoodsReceiptDetail>(`/${id}/cancel`, { reason });
	}

	/** GOODS_RECEIPT_UPDATE. PDF / JPG / PNG / WebP ≤ 20 MB; phiếu đã huỷ → 409 */
	uploadInvoiceFile(id: string, file: File) {
		const form = new FormData();
		form.append("file", file);
		return this.http.put<GoodsReceiptDetail>(`/${id}/invoice-file`, form);
	}

	/** GOODS_RECEIPT_VIEW. Link ký sẵn sống 5 phút */
	downloadInvoiceFile(id: string) {
		return this.http.get<DownloadUrl>(`/${id}/invoice-file`);
	}

	/** GOODS_RECEIPT_UPDATE. Trả chi tiết phiếu (200) */
	removeInvoiceFile(id: string) {
		return this.http.delete<GoodsReceiptDetail>(`/${id}/invoice-file`);
	}
}
