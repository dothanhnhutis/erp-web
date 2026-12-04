import type { FetchAPI } from "./api";
import type { StockDocKind } from "./stock-types";
import type { DateString, UserRef } from "./types";

// Khoá sổ kho theo tháng (`/inventory-periods`). Kỳ trên đường dẫn dạng `YYYY-MM`.
// Xem: STOCK_VIEW; khoá / mở lại: INVENTORY_PERIOD_CLOSE.

/** `YYYY-MM` */
export type PeriodMonth = string;

/** OPEN = chưa khoá hoặc đã mở lại */
export type PeriodStatus = "OPEN" | "CLOSED";

export type PeriodAction = "CLOSE" | "REOPEN";

/** Kỳ đã từng khoá */
export type InventoryPeriod = {
	period: PeriodMonth;
	status: PeriodStatus;
	closed_at: string;
	closed_by: UserRef;
	reopened_at: string | null;
	reopened_by: UserRef | null;
	reopen_reason: string | null;
	/** Số dòng tồn cuối kỳ (lô × vị trí) đã chụp lúc khoá */
	balance_count: number;
	updated_at: string;
};

export type InventoryPeriodList = {
	/** Kỳ khoá gần nhất; bút toán có ngày tới hết kỳ này bị từ chối */
	latest_closed: PeriodMonth | null;
	/** Kỳ phải khoá tiếp theo (`null` = sổ kho chưa có bút toán nào) */
	next_to_close: PeriodMonth | null;
	/** Tháng hiện tại (giờ VN): chỉ khoá được kỳ trước tháng này */
	current_period: PeriodMonth;
	/** Mới nhất trước */
	items: InventoryPeriod[];
};

export type PeriodEvent = {
	id: string;
	action: PeriodAction;
	reason: string | null;
	created_by: UserRef;
	created_at: string;
};

/** Phiếu kiểm kê đang đếm (chặn khoá kỳ) */
export type CountingCount = {
	id: string;
	count_number: string;
	started_at: string;
};

/** Phiếu nháp có ngày chứng từ trong kỳ */
export type DraftDocument = {
	/** OPENING | GOODS_RECEIPT | TRANSFER | ISSUE | ADJUSTMENT */
	kind: StockDocKind;
	id: string;
	number: string;
	doc_date: DateString;
};

export type InventoryPeriodDetail = {
	period: PeriodMonth;
	/** CLOSED cả với tháng trước kỳ khoá đầu tiên */
	status: PeriodStatus;
	/** `null` = kỳ chưa từng khoá */
	record: InventoryPeriod | null;
	/** Cũ nhất trước */
	events: PeriodEvent[];
	can_close: boolean;
	close_blocked_reason: string | null;
	can_reopen: boolean;
	counting_counts: CountingCount[];
	/** Tối đa 100 phiếu, theo ngày */
	draft_documents: DraftDocument[];
	draft_document_count: number;
};

export class InventoryPeriodApi {
	constructor(private readonly http: FetchAPI) {}

	list() {
		return this.http.get<InventoryPeriodList>("");
	}

	get(period: PeriodMonth) {
		return this.http.get<InventoryPeriodDetail>(`/${period}`);
	}

	/** INVENTORY_PERIOD_CLOSE. Chỉ kỳ `next_to_close`, trước tháng hiện tại */
	close(period: PeriodMonth) {
		return this.http.post<InventoryPeriodDetail>(`/${period}/close`);
	}

	/** INVENTORY_PERIOD_CLOSE. Chỉ kỳ khoá gần nhất */
	reopen(period: PeriodMonth, reason?: string) {
		return this.http.post<InventoryPeriodDetail>(`/${period}/reopen`, {
			reason: reason || null,
		});
	}
}
