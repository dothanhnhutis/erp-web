import type { FetchAPI } from "./api";
import type {
	CountStatus,
	ItemRef,
	LotSummary,
	ParentRef,
	StockBin,
	StockDocAudit,
	UserRef,
} from "./stock-types";
import type { DateString, Decimal, Page, PageQuery } from "./types";

/** Phiếu kiểm kê (danh sách + phần đầu của chi tiết) */
export type StockCount = StockDocAudit & {
	id: string;
	/** vd `SC2611-0001` */
	count_number: string;
	/** Phạm vi: kho (+ khu vực) (+ vị trí) */
	location: ParentRef;
	zone: ParentRef | null;
	bin: ParentRef | null;
	status: CountStatus;
	started_at: string | null;
	started_by: UserRef | null;
	notes: string | null;
	line_count: number;
	counted_line_count: number;
	created_by: UserRef;
};

export type StockCountLine = {
	id: string;
	line_no: number;
	item: ItemRef;
	lot: LotSummary;
	bin: StockBin;
	/** Tồn sổ lúc bắt đầu đếm; `null` khi không có quyền ghi sổ kiểm kê (đếm mù) */
	system_qty_base: Decimal | null;
	counted_qty_base: Decimal | null;
	/** Đếm − sổ; `null` khi chưa đếm hoặc đếm mù */
	diff_qty_base: Decimal | null;
	counted_at: string | null;
	counted_by: UserRef | null;
	notes: string | null;
	created_at: string;
	updated_at: string;
};

export type StockCountDetail = StockCount & { lines: StockCountLine[] };

/** Sort: `status` | `count_number` | `started_at` | `created_at` | `updated_at` */
export type StockCountListQuery = PageQuery & {
	status?: CountStatus;
	location_id?: string;
	zone_id?: string;
	/** Ngày bắt đầu đếm (chưa đếm thì ngày tạo) */
	date_from?: DateString;
	date_to?: DateString;
};

export type CreateStockCountInput = {
	location_id: string;
	zone_id?: string;
	/** Kiểm một vị trí phải chọn cả khu vực */
	storage_bin_id?: string;
	notes?: string | null;
};

/** Đổi phạm vi = gửi lại đủ `location_id` (+ `zone_id`, `storage_bin_id`; vắng = cả kho / khu vực) */
export type UpdateStockCountInput = {
	location_id?: string;
	zone_id?: string;
	storage_bin_id?: string;
	notes?: string;
};

/** Nhập / sửa số đếm (đơn vị cơ sở, ≥ 0) */
export type UpdateCountLineInput = {
	counted_qty_base?: Decimal;
	notes?: string;
};

/** Lô tìm thấy ngoài danh sách (vị trí trong phạm vi) */
export type AddCountLineInput = {
	lot_id: string;
	storage_bin_id: string;
	counted_qty_base: Decimal;
	notes?: string | null;
};

export class StockCountApi {
	constructor(private readonly http: FetchAPI) {}

	/** STOCK_COUNT_VIEW */
	list(query: StockCountListQuery) {
		return this.http.get<Page<StockCount>>("", { params: query });
	}

	/** Đếm mù theo quyền STOCK_COUNT_POST */
	get(id: string) {
		return this.http.get<StockCountDetail>(`/${id}`);
	}

	/** STOCK_COUNT_CREATE */
	create(input: CreateStockCountInput) {
		return this.http.post<StockCountDetail>("", input);
	}

	/** STOCK_COUNT_UPDATE. Chỉ phiếu nháp */
	update(id: string, input: UpdateStockCountInput) {
		return this.http.patch<StockCountDetail>(`/${id}`, input);
	}

	/** STOCK_COUNT_DELETE. Chỉ phiếu nháp */
	remove(id: string) {
		return this.http.delete<void>(`/${id}`);
	}

	/** STOCK_COUNT_UPDATE. Nháp → đang đếm: khoá vị trí, chụp tồn sổ. Vị trí đang thuộc phiếu khác → 409 */
	start(id: string) {
		return this.http.post<StockCountDetail>(`/${id}/start`);
	}

	/** STOCK_COUNT_UPDATE. Lô tìm thấy ngoài danh sách */
	addLine(id: string, input: AddCountLineInput) {
		return this.http.post<StockCountDetail>(`/${id}/lines`, input);
	}

	/** STOCK_COUNT_UPDATE. Chỉ khi đang đếm */
	updateLine(id: string, lineId: string, input: UpdateCountLineInput) {
		return this.http.patch<StockCountDetail>(`/${id}/lines/${lineId}`, input);
	}

	/** STOCK_COUNT_POST. Đang đếm → ghi sổ chênh lệch. Còn dòng chưa đếm → 422 */
	post(id: string) {
		return this.http.post<StockCountDetail>(`/${id}/post`);
	}

	/** STOCK_COUNT_POST. Đang đếm → mở khoá vị trí; đã ghi sổ → đảo chênh lệch */
	cancel(id: string, reason: string) {
		return this.http.post<StockCountDetail>(`/${id}/cancel`, { reason });
	}
}
