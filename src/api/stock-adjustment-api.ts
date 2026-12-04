import type { FetchAPI } from "./api";
import type {
	AdjustmentReason,
	ItemRef,
	LotSummary,
	StockBin,
	StockDocHeader,
	StockDocStatus,
} from "./stock-types";
import type { DateString, Decimal, Page, PageQuery } from "./types";

/** Phiếu điều chỉnh tồn (danh sách + phần đầu của chi tiết) */
export type StockAdjustment = StockDocHeader & {
	/** vd `AJ2611-0001` */
	adjustment_number: string;
	adjusted_at: string;
	reason_code: AdjustmentReason;
};

export type StockAdjustmentLine = {
	id: string;
	line_no: number;
	item: ItemRef;
	lot: LotSummary;
	bin: StockBin;
	/** Đơn vị cơ sở; dương = tăng, âm = giảm */
	qty_delta_base: Decimal;
	notes: string | null;
	created_at: string;
	updated_at: string;
};

export type StockAdjustmentDetail = StockAdjustment & {
	lines: StockAdjustmentLine[];
};

/** Sort: `status` | `adjustment_number` | `adjusted_at` | `created_at` | `updated_at` */
export type StockAdjustmentListQuery = PageQuery & {
	status?: StockDocStatus;
	reason_code?: AdjustmentReason;
	item_id?: string;
	lot_id?: string;
	location_id?: string;
	date_from?: DateString;
	date_to?: DateString;
};

export type AdjustmentLineInput = {
	lot_id: string;
	storage_bin_id: string;
	/** Đơn vị cơ sở; khác 0, dấu phải hợp với lý do của phiếu */
	qty_delta_base: Decimal;
	notes?: string | null;
};

/** Không đổi được lô / vị trí */
export type UpdateAdjustmentLineInput = {
	qty_delta_base?: Decimal;
	notes?: string;
};

export type CreateStockAdjustmentInput = {
	/** Vắng = lúc tạo phiếu; không được sau hiện tại */
	adjusted_at?: string;
	reason_code: AdjustmentReason;
	reason?: string | null;
	notes?: string | null;
	lines?: AdjustmentLineInput[];
};

/** Đổi `reason_code` → mọi dòng phải hợp chiều của lý do mới */
export type UpdateStockAdjustmentInput = {
	adjusted_at?: string;
	reason_code?: AdjustmentReason;
	reason?: string;
	notes?: string;
};

export class StockAdjustmentApi {
	constructor(private readonly http: FetchAPI) {}

	/** STOCK_ADJUSTMENT_VIEW */
	list(query: StockAdjustmentListQuery) {
		return this.http.get<Page<StockAdjustment>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<StockAdjustmentDetail>(`/${id}`);
	}

	/** STOCK_ADJUSTMENT_CREATE */
	create(input: CreateStockAdjustmentInput) {
		return this.http.post<StockAdjustmentDetail>("", input);
	}

	/** STOCK_ADJUSTMENT_UPDATE. Chỉ phiếu nháp */
	update(id: string, input: UpdateStockAdjustmentInput) {
		return this.http.patch<StockAdjustmentDetail>(`/${id}`, input);
	}

	/** STOCK_ADJUSTMENT_DELETE. Chỉ phiếu nháp */
	remove(id: string) {
		return this.http.delete<void>(`/${id}`);
	}

	addLine(id: string, input: AdjustmentLineInput) {
		return this.http.post<StockAdjustmentDetail>(`/${id}/lines`, input);
	}

	updateLine(id: string, lineId: string, input: UpdateAdjustmentLineInput) {
		return this.http.patch<StockAdjustmentDetail>(
			`/${id}/lines/${lineId}`,
			input,
		);
	}

	removeLine(id: string, lineId: string) {
		return this.http.delete<void>(`/${id}/lines/${lineId}`);
	}

	/** STOCK_ADJUSTMENT_POST. Giảm quá tồn → 409 */
	post(id: string) {
		return this.http.post<StockAdjustmentDetail>(`/${id}/post`);
	}

	/** STOCK_ADJUSTMENT_POST */
	cancel(id: string, reason: string) {
		return this.http.post<StockAdjustmentDetail>(`/${id}/cancel`, { reason });
	}
}
