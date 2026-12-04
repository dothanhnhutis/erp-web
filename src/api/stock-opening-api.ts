import type { FetchAPI } from "./api";
import type {
	ItemRef,
	LotStatus,
	StockBin,
	StockDocStatus,
	UserRef,
	VendorLotRef,
} from "./stock-types";
import type { DateString, Decimal, Page, PageQuery } from "./types";

/** Phiếu tồn đầu kỳ (danh sách + phần đầu của chi tiết) */
export type StockOpening = {
	id: string;
	/** vd `OB2611-0001` */
	opening_number: string;
	opening_date: DateString;
	status: StockDocStatus;
	notes: string | null;
	line_count: number;
	total_value_vnd: Decimal;
	created_by: UserRef;
	posted_by: UserRef | null;
	posted_at: string | null;
	cancelled_by: UserRef | null;
	cancelled_at: string | null;
	cancel_reason: string | null;
	created_at: string;
	updated_at: string;
};

export type StockOpeningLine = {
	id: string;
	line_no: number;
	item: ItemRef;
	bin: StockBin;
	uom_id: string;
	uom_code: string;
	uom_name: string;
	conversion_factor: Decimal;
	qty: Decimal;
	qty_base: Decimal;
	/** `null` = hệ thống tự cấp mã khi ghi sổ */
	lot_code: string | null;
	vendor_lot: VendorLotRef | null;
	lot_status: LotStatus;
	/** Giá vốn VND / 1 đơn vị cơ sở */
	unit_cost_vnd: Decimal;
	value_vnd: Decimal;
	/** Lô tạo ra / dùng lại khi ghi sổ */
	lot: { id: string; lot_code: string } | null;
	package_count: number | null;
	notes: string | null;
	created_at: string;
	updated_at: string;
};

export type StockOpeningDetail = StockOpening & { lines: StockOpeningLine[] };

/** Sort: `opening_number` | `opening_date` | `status` | `created_at` | `updated_at` */
export type StockOpeningListQuery = PageQuery & {
	status?: StockDocStatus;
	item_id?: string;
	date_from?: DateString;
	date_to?: DateString;
};

export type OpeningLineInput = {
	item_id: string;
	storage_bin_id: string;
	uom_id: string;
	qty: Decimal;
	/** Trống = hệ thống cấp `LOTyymm-nnnn` khi ghi sổ */
	lot_code?: string | null;
	vendor_lot_id?: string | null;
	/** Mặc định RELEASED */
	lot_status?: LotStatus;
	unit_cost_vnd: Decimal;
	package_count?: number | null;
	notes?: string | null;
};

/** Không đổi được hàng. `lot_code: ""` = để hệ thống cấp; `vendor_lot_id: null` = gỡ */
export type UpdateOpeningLineInput = {
	storage_bin_id?: string;
	uom_id?: string;
	qty?: Decimal;
	lot_code?: string;
	vendor_lot_id?: string | null;
	lot_status?: LotStatus;
	unit_cost_vnd?: Decimal;
	package_count?: number | null;
	notes?: string;
};

export type CreateStockOpeningInput = {
	/** Trống = hôm nay; không được sau hôm nay */
	opening_date?: DateString;
	notes?: string | null;
	lines?: OpeningLineInput[];
};

export type UpdateStockOpeningInput = {
	opening_date?: DateString;
	notes?: string;
};

export class StockOpeningApi {
	constructor(private readonly http: FetchAPI) {}

	/** STOCK_OPENING_VIEW */
	list(query: StockOpeningListQuery) {
		return this.http.get<Page<StockOpening>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<StockOpeningDetail>(`/${id}`);
	}

	/** STOCK_OPENING_CREATE */
	create(input: CreateStockOpeningInput) {
		return this.http.post<StockOpeningDetail>("", input);
	}

	/** STOCK_OPENING_UPDATE. Chỉ phiếu nháp */
	update(id: string, input: UpdateStockOpeningInput) {
		return this.http.patch<StockOpeningDetail>(`/${id}`, input);
	}

	/** STOCK_OPENING_DELETE. Chỉ phiếu nháp */
	remove(id: string) {
		return this.http.delete<void>(`/${id}`);
	}

	addLine(id: string, input: OpeningLineInput) {
		return this.http.post<StockOpeningDetail>(`/${id}/lines`, input);
	}

	updateLine(id: string, lineId: string, input: UpdateOpeningLineInput) {
		return this.http.patch<StockOpeningDetail>(`/${id}/lines/${lineId}`, input);
	}

	removeLine(id: string, lineId: string) {
		return this.http.delete<void>(`/${id}/lines/${lineId}`);
	}

	/** STOCK_OPENING_POST. Kỳ kho đã khoá sổ → 409 */
	post(id: string) {
		return this.http.post<StockOpeningDetail>(`/${id}/post`);
	}

	/** STOCK_OPENING_POST. Hàng đã xuất / chuyển bớt → 409 */
	cancel(id: string, reason: string) {
		return this.http.post<StockOpeningDetail>(`/${id}/cancel`, { reason });
	}
}
