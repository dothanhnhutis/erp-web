// Kiểu dùng chung cho các module kho của erp-be (phiếu kho, lô, lô NCC, nhãn...).
import type { DateString, Decimal, Page, UserRef } from "./types";
import type { ItemRef, ItemType, VendorRef } from "./vendor-api";
import type { BinType } from "./warehouse-api";

export type { BinType, ItemRef, ItemType, UserRef, VendorRef };

/**
 * Ngày có thể chỉ ghi tháng: `"YYYY-MM-DD"` hoặc `"YYYY-MM"` (vd hạn dùng in "03/2027").
 * BE trả lại đúng dạng đã nhập; dạng tháng tính như ngày 01 của tháng.
 */
export type PartialDate = string;

/** Trạng thái phiếu kho (tồn đầu kỳ, nhập, chuyển, xuất, điều chỉnh) */
export type StockDocStatus = "DRAFT" | "POSTED" | "CANCELLED";

/** Trạng thái QC của lô */
export type LotStatus = "QUARANTINE" | "RELEASED" | "REJECTED" | "RETEST";

/** Kho / khu vực trong tham chiếu vị trí */
export type ParentRef = {
	id: string;
	code: string;
	name: string;
	is_active: boolean;
};

/** Vị trí lưu kho trong response của phiếu / tồn */
export type StockBin = {
	id: string;
	code: string;
	name: string;
	bin_type: BinType;
	zone: ParentRef;
	location: ParentRef;
	/** Vị trí + khu vực + kho đều đang bật */
	is_usable: boolean;
};

/** Lô NCC gắn trong lô / dòng phiếu */
export type VendorLotRef = {
	id: string;
	vendor_lot_code: string;
	/** `null` = mua lẻ không có NCC trong danh mục */
	vendor: VendorRef | null;
	manufacturer: string | null;
	mfg_date: PartialDate | null;
	expiry_date: PartialDate | null;
	has_coa: boolean;
};

/** File đính kèm (COA, file hoá đơn) */
export type FileInfo = {
	file_id: string;
	original_name: string;
	mime_type: string;
	size: number;
	uploaded_by: UserRef;
	uploaded_at: string;
};

/** Link tải ký sẵn (sống 5 phút) */
export type DownloadUrl = {
	url: string;
	expires_at: string;
};

export type StockDocKind =
	| "OPENING"
	| "GOODS_RECEIPT"
	| "TRANSFER"
	| "ISSUE"
	| "COUNT"
	| "ADJUSTMENT"
	| "PRODUCTION_RECEIPT"
	| "PRODUCTION_RETURN"
	| "VENDOR_INVOICE";

/** Chứng từ gốc của một biến động / lô */
export type StockDocRef = {
	kind: StockDocKind;
	id: string;
	number: string;
};

export type MovementType =
	| "OPENING"
	| "RECEIPT"
	| "TRANSFER_OUT"
	| "TRANSFER_IN"
	| "ISSUE"
	| "RETURN_OUT"
	| "SCRAP"
	| "ADJUSTMENT"
	| "PRODUCTION_IN"
	| "PRODUCTION_RETURN"
	| "COST_ADJUSTMENT";

export type IssueType =
	| "PRODUCTION"
	| "QC_SAMPLE"
	| "SALE"
	| "RETURN_VENDOR"
	| "SCRAP";

/** Lý do điều chỉnh tồn: DAMAGE / LOSS / EXPIRED chỉ giảm, FOUND chỉ tăng, OTHER cả hai */
export type AdjustmentReason =
	| "DAMAGE"
	| "LOSS"
	| "FOUND"
	| "EXPIRED"
	| "OTHER";

/** Trạng thái phiếu kiểm kê */
export type CountStatus = "DRAFT" | "COUNTING" | "POSTED" | "CANCELLED";

/** Lô rút gọn trong biến động / tồn */
export type LotSummary = {
	id: string;
	lot_code: string;
	status: LotStatus;
	vendor_lot_code: string | null;
	expiry_date: PartialDate | null;
	is_expired: boolean;
	received_at: string;
};

// ----------------------------------------------------------------------------
// Sổ kho / thẻ kho / NXT
// ----------------------------------------------------------------------------

/** Một bút toán sổ kho (`GET /stock/movements`) */
export type Movement = {
	id: string;
	movement_type: MovementType;
	movement_at: string;
	item: ItemRef;
	lot: LotSummary;
	bin: StockBin;
	/** + nhập, − xuất; 0 với điều chỉnh giá vốn */
	qty_base: Decimal;
	unit_cost_vnd: Decimal;
	value_vnd: Decimal;
	document: StockDocRef;
	/** Bút toán đảo (huỷ chứng từ) của bút toán này */
	reverses_movement_id: string | null;
	created_by: UserRef;
	notes: string | null;
	created_at: string;
};

/** Tổng của một khoảng ngày: đầu kỳ + nhập − xuất + điều chỉnh giá = cuối kỳ */
export type StockTotals = {
	opening_qty: Decimal;
	opening_value: Decimal;
	in_qty: Decimal;
	in_value: Decimal;
	out_qty: Decimal;
	out_value: Decimal;
	/** Điều chỉnh giá vốn (hoá đơn NCC), không có lượng */
	adjust_value: Decimal;
	closing_qty: Decimal;
	closing_value: Decimal;
};

/** Dòng thẻ kho: bút toán + tách nhập / xuất + tồn luỹ kế sau bút toán */
export type StockCardEntry = Movement & {
	in_qty: Decimal;
	out_qty: Decimal;
	in_value: Decimal;
	out_value: Decimal;
	/** Chênh lệch giá trị của bút toán điều chỉnh giá vốn; dòng khác = 0 */
	adjust_value: Decimal;
	balance_qty: Decimal;
	balance_value: Decimal;
};

/** Thẻ kho (của hàng hoặc của lô): tổng cả khoảng ngày + các dòng phân trang */
export type StockCard = {
	item: ItemRef;
	from: DateString;
	to: DateString;
	totals: StockTotals;
	entries: Page<StockCardEntry>;
};

/** Thông tin người lập / ghi sổ / huỷ chung của phiếu kho */
export type StockDocAudit = {
	created_at: string;
	updated_at: string;
	posted_by: UserRef | null;
	posted_at: string | null;
	cancelled_by: UserRef | null;
	cancelled_at: string | null;
	cancel_reason: string | null;
};

/** Phần đầu chung của phiếu chuyển / xuất / điều chỉnh (người lập, ghi sổ, huỷ) */
export type StockDocHeader = StockDocAudit & {
	id: string;
	status: StockDocStatus;
	reason: string | null;
	notes: string | null;
	line_count: number;
	created_by: UserRef;
};

/** Khai báo lô NCC mới ngay trên dòng phiếu */
export type NewVendorLotInput = {
	vendor_lot_code: string;
	manufacturer?: string | null;
	mfg_date?: PartialDate | null;
	expiry_date?: PartialDate | null;
};

export type { DateString, Decimal };
