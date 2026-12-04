import type { FetchAPI } from "./api";
import type { LotBalance } from "./lot-api";
import type { IssueLineInput } from "./stock-issue-api";
import type {
	BinType,
	DateString,
	IssueType,
	ItemRef,
	ItemType,
	LotStatus,
	LotSummary,
	Movement,
	MovementType,
	StockBin,
	StockCard,
	StockTotals,
} from "./stock-types";
import type { Decimal, Page } from "./types";

// `/stock`: tồn, sổ kho, thẻ kho, NXT, cảnh báo, gợi ý lô xuất. Mọi endpoint cần STOCK_VIEW.

// ----------------------------------------------------------------------------
// Tồn kho
// ----------------------------------------------------------------------------

/** Tồn của một (lô, vị trí) */
export type Balance = {
	item: ItemRef;
	lot: LotSummary;
	bin: StockBin;
	qty_base: Decimal;
	/** Đang giữ cho lệnh sản xuất */
	reserved_qty_base: Decimal;
	/** = tồn − đang giữ */
	available_qty_base: Decimal;
	unit_cost_vnd: Decimal;
	value_vnd: Decimal;
	updated_at: string;
};

/**
 * `q` tìm mã / tên hàng, mã lô, số lô NCC. Sort: `item_code` | `lot_code` | `expiry_date` |
 * `received_at` | `bin_code` | `qty_base`; vắng = FEFO (`item_code,expiry_date,received_at`).
 */
export type BalanceListQuery = {
	page?: number;
	page_size?: number;
	q?: string;
	sort?: string;
	item_id?: string;
	lot_id?: string;
	location_id?: string;
	zone_id?: string;
	storage_bin_id?: string;
	item_type?: ItemType;
	lot_status?: LotStatus;
	bin_type?: BinType;
	/** Lô hết hạn trước ngày này (gồm lô đã hết hạn) */
	expires_before?: DateString;
	/** Gồm cả dòng tồn đã về 0 */
	include_zero?: boolean;
};

/** Mới nhất trước; không sort */
export type MovementListQuery = {
	page?: number;
	page_size?: number;
	item_id?: string;
	lot_id?: string;
	storage_bin_id?: string;
	location_id?: string;
	movement_type?: MovementType;
	from?: DateString;
	to?: DateString;
};

/** `from`, `to` bắt buộc */
export type StockCardQuery = {
	from: DateString;
	to: DateString;
	lot_id?: string;
	storage_bin_id?: string;
	location_id?: string;
	page?: number;
	page_size?: number;
};

/** Nhập – xuất – tồn theo mã hàng */
export type StockSummaryQuery = {
	from: DateString;
	to: DateString;
	location_id?: string;
	item_type?: ItemType;
	q?: string;
	page?: number;
	page_size?: number;
};

export type StockSummaryRow = StockTotals & { item: ItemRef };

// ----------------------------------------------------------------------------
// Cảnh báo
// ----------------------------------------------------------------------------

export type ExpiringAlertQuery = {
	page?: number;
	page_size?: number;
	/** 0–3650; vắng = ngưỡng riêng của từng hàng, không có thì ngưỡng mặc định */
	within_days?: number;
	location_id?: string;
	item_type?: ItemType;
	item_id?: string;
	status?: LotStatus;
	/** true = chỉ lô đã hết hạn, false = chỉ lô chưa hết hạn */
	expired?: boolean;
};

export type RetestAlertQuery = {
	page?: number;
	page_size?: number;
	within_days?: number;
	location_id?: string;
	item_type?: ItemType;
	item_id?: string;
};

/** `location_id` chỉ lọc phần tồn; PO đang về tính chung mọi kho */
export type LowStockAlertQuery = {
	page?: number;
	page_size?: number;
	location_id?: string;
	item_type?: ItemType;
};

export type ExpiringLot = {
	item: ItemRef;
	lot: LotSummary;
	/** ≤ 0 = đã hết hạn */
	days_left: number;
	/** Ngưỡng đã áp cho lô này */
	warning_days: number;
	qty_base: Decimal;
	value_vnd: Decimal;
	balances: LotBalance[];
};

export type RetestDueLot = {
	item: ItemRef;
	lot: LotSummary;
	retest_date: DateString;
	/** ≤ 0 = đã đến / quá ngày kiểm lại */
	days_left: number;
	qty_base: Decimal;
	value_vnd: Decimal;
	balances: LotBalance[];
};

export type LowStockItem = {
	item: ItemRef;
	min_stock_qty_base: Decimal;
	reorder_qty_base: Decimal | null;
	/** Lô đã duyệt, chưa hết hạn */
	released_qty_base: Decimal;
	/** Lô chờ QC, chưa hết hạn */
	quarantine_qty_base: Decimal;
	/** PO đã xác nhận còn chưa nhận đủ */
	on_order_qty_base: Decimal;
	/** = đã duyệt + chờ QC + PO đang về */
	available_qty_base: Decimal;
	shortage_qty_base: Decimal;
	/** Lượng thiếu, không ít hơn lượng đặt gợi ý */
	suggested_order_qty_base: Decimal;
};

/** Số đếm cho huy hiệu (mọi kho, ngưỡng mặc định của từng hàng) */
export type AlertSummary = {
	expired: number;
	expiring: number;
	retest_due: number;
	low_stock: number;
	expiry_warning_days: number;
	retest_warning_days: number;
};

// ----------------------------------------------------------------------------
// Gợi ý lô xuất
// ----------------------------------------------------------------------------

export type PickSuggestionInput = {
	issue_type: IssueType;
	/** Xuất sản xuất: tính cả phần lệnh này đang giữ, ưu tiên lô đã giữ */
	production_order_id?: string;
	/** Vắng = hiện tại */
	issued_at?: string;
	/** Tối đa 100 dòng */
	lines: IssueLineInput[];
};

export type PickedLot = {
	lot: LotSummary;
	bin: StockBin;
	uom_id: string;
	uom_code: string;
	qty: Decimal;
	qty_base: Decimal;
	/** Tồn còn xuất được tại (lô, vị trí), đã trừ phần gợi ý cho các dòng trước */
	available_qty_base: Decimal;
};

/** Gợi ý cho một dòng: `error` (dòng không hợp lệ) hoặc các lô + phần thiếu */
export type PickSuggestion = {
	/** Thứ tự dòng trong yêu cầu (từ 1) */
	line: number;
	item?: ItemRef;
	requested_qty_base: Decimal | null;
	picks: PickedLot[];
	/** Phần thiếu (đơn vị cơ sở); 0 = đủ */
	short_qty_base: Decimal | null;
	error?: string;
};

export class StockApi {
	constructor(private readonly http: FetchAPI) {}

	balances(query: BalanceListQuery) {
		return this.http.get<Page<Balance>>("/balances", { params: query });
	}

	movements(query: MovementListQuery) {
		return this.http.get<Page<Movement>>("/movements", { params: query });
	}

	/** Thẻ kho của một hàng (tối đa 100 dòng / trang) */
	itemCard(itemId: string, query: StockCardQuery) {
		return this.http.get<StockCard>(`/items/${itemId}/card`, {
			params: query,
		});
	}

	summary(query: StockSummaryQuery) {
		return this.http.get<Page<StockSummaryRow>>("/summary", { params: query });
	}

	expiringAlerts(query: ExpiringAlertQuery) {
		return this.http.get<Page<ExpiringLot>>("/alerts/expiring", {
			params: query,
		});
	}

	retestAlerts(query: RetestAlertQuery) {
		return this.http.get<Page<RetestDueLot>>("/alerts/retest-due", {
			params: query,
		});
	}

	lowStockAlerts(query: LowStockAlertQuery) {
		return this.http.get<Page<LowStockItem>>("/alerts/low-stock", {
			params: query,
		});
	}

	alertSummary() {
		return this.http.get<AlertSummary>("/alerts/summary");
	}

	/** STOCK_VIEW. Gợi ý lô FEFO cho các dòng như lúc thêm dòng xuất, không ghi gì */
	pickSuggestions(input: PickSuggestionInput) {
		return this.http.post<PickSuggestion[]>("/pick-suggestions", input);
	}
}
