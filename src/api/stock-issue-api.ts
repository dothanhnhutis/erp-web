import type { FetchAPI } from "./api";
import type {
	IssueType,
	ItemRef,
	LotSummary,
	StockBin,
	StockDocHeader,
	StockDocStatus,
	UserRef,
	VendorRef,
} from "./stock-types";
import type { DateString, Decimal, Page, PageQuery } from "./types";

/** Lệnh sản xuất rút gọn trong phiếu xuất */
export type ProductionOrderRef = {
	id: string;
	order_number: string;
	batch_no: string;
};

/** Phiếu xuất kho (danh sách + phần đầu của chi tiết) */
export type StockIssue = StockDocHeader & {
	/** vd `IS2611-0001` */
	issue_number: string;
	issue_type: IssueType;
	production_order: ProductionOrderRef | null;
	vendor: VendorRef | null;
	/** Bên nhận ghi tay (khách hàng, NCC ngoài danh mục...) */
	counterparty: string | null;
	issued_at: string;
};

export type StockIssueLine = {
	id: string;
	line_no: number;
	item: ItemRef;
	/** Trạng thái QC / hạn dùng hiện tại của lô */
	lot: LotSummary;
	bin: StockBin;
	/** Đơn vị xuất; mã / tên / hệ số là bản chụp lúc ghi dòng */
	uom_id: string;
	uom_code: string;
	uom_name: string;
	conversion_factor: Decimal;
	/** SL ghi sổ: sau khi cân = số cân thực tế */
	qty: Decimal;
	qty_base: Decimal;
	/** SL theo công thức do kho lập (đơn vị `uom_code`) */
	planned_qty: Decimal;
	/** Dòng định mức của lệnh sản xuất */
	material_id: string | null;
	/** Người nhập số cân thực tế */
	weighed_by: UserRef | null;
	weighed_at: string | null;
	/** Người xác nhận cân (khác người cân) */
	verified_by: UserRef | null;
	verified_at: string | null;
	notes: string | null;
	created_at: string;
	updated_at: string;
};

export type StockIssueDetail = StockIssue & { lines: StockIssueLine[] };

/** Sort: `status` | `issue_number` | `issued_at` | `created_at` | `updated_at` */
export type StockIssueListQuery = PageQuery & {
	status?: StockDocStatus;
	issue_type?: IssueType;
	vendor_id?: string;
	production_order_id?: string;
	item_id?: string;
	lot_id?: string;
	/** Phiếu có dòng xuất từ kho này */
	location_id?: string;
	date_from?: DateString;
	date_to?: DateString;
};

/**
 * Một dòng xuất. `uom_id` vắng → đơn vị chính.
 * Có cả `lot_id` + `storage_bin_id` → xuất đúng chỗ đó; thiếu → BE chọn theo FEFO trong các chỗ
 * khớp (giới hạn trong kho `location_id` nếu có) và có thể tách thành nhiều dòng.
 * Hàng quản lý theo lô phải gửi `lot_id`.
 */
export type IssueLineInput = {
	item_id: string;
	lot_id?: string;
	storage_bin_id?: string;
	location_id?: string;
	uom_id?: string;
	qty: Decimal;
	/** Xuất sản xuất: dòng định mức của lệnh (vắng → tự gắn khi lệnh chỉ có một dòng của hàng) */
	material_id?: string;
	notes?: string | null;
};

/** Đổi đơn vị / SL sau khi đã cân → xoá số cân + xác nhận, SL về theo công thức. Không đổi được hàng / lô / vị trí (xoá rồi thêm lại) */
export type UpdateIssueLineInput = {
	uom_id?: string;
	qty?: Decimal;
	notes?: string;
};

export type CreateStockIssueInput = {
	issue_type: IssueType;
	/** Bắt buộc với PRODUCTION, không có với loại khác */
	production_order_id?: string;
	vendor_id?: string;
	counterparty?: string | null;
	/** Vắng = lúc tạo phiếu; không được sau hiện tại */
	issued_at?: string;
	reason?: string | null;
	notes?: string | null;
	lines?: IssueLineInput[];
};

/** Không đổi được loại phiếu / lệnh. `vendor_id: null` = bỏ NCC */
export type UpdateStockIssueInput = {
	vendor_id?: string | null;
	counterparty?: string;
	issued_at?: string;
	reason?: string;
	notes?: string;
};

export class StockIssueApi {
	constructor(private readonly http: FetchAPI) {}

	/** STOCK_ISSUE_VIEW */
	list(query: StockIssueListQuery) {
		return this.http.get<Page<StockIssue>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<StockIssueDetail>(`/${id}`);
	}

	/** STOCK_ISSUE_CREATE */
	create(input: CreateStockIssueInput) {
		return this.http.post<StockIssueDetail>("", input);
	}

	/** STOCK_ISSUE_UPDATE. Chỉ phiếu nháp */
	update(id: string, input: UpdateStockIssueInput) {
		return this.http.patch<StockIssueDetail>(`/${id}`, input);
	}

	/** STOCK_ISSUE_DELETE. Chỉ phiếu nháp */
	remove(id: string) {
		return this.http.delete<void>(`/${id}`);
	}

	/** Một dòng gửi lên có thể thành nhiều dòng theo lô (FEFO) */
	addLine(id: string, input: IssueLineInput) {
		return this.http.post<StockIssueDetail>(`/${id}/lines`, input);
	}

	updateLine(id: string, lineId: string, input: UpdateIssueLineInput) {
		return this.http.patch<StockIssueDetail>(`/${id}/lines/${lineId}`, input);
	}

	removeLine(id: string, lineId: string) {
		return this.http.delete<void>(`/${id}/lines/${lineId}`);
	}

	/** STOCK_ISSUE_UPDATE. Tối đa 200 dòng; một dòng lỗi → không thêm dòng nào */
	addLines(id: string, lines: IssueLineInput[]) {
		return this.http.post<StockIssueDetail>(`/${id}/lines/bulk`, { lines });
	}

	/** STOCK_ISSUE_WEIGH. Phiếu xuất sản xuất nháp: số cân thực tế (đơn vị của dòng), xoá xác nhận cũ */
	weighLine(id: string, lineId: string, qty: Decimal) {
		return this.http.post<StockIssueDetail>(`/${id}/lines/${lineId}/weigh`, {
			qty,
		});
	}

	/** STOCK_ISSUE_WEIGH. Dòng đã cân; người xác nhận phải khác người cân */
	verifyLine(id: string, lineId: string) {
		return this.http.post<StockIssueDetail>(`/${id}/lines/${lineId}/verify`);
	}

	/**
	 * STOCK_ISSUE_POST. Lô / vị trí không còn hợp luật → 422; không đủ tồn → 409;
	 * lệnh pha chế còn dòng chưa cân / chưa xác nhận → 422
	 */
	post(id: string) {
		return this.http.post<StockIssueDetail>(`/${id}/post`);
	}

	/** STOCK_ISSUE_POST. Hàng về lại lô + vị trí */
	cancel(id: string, reason: string) {
		return this.http.post<StockIssueDetail>(`/${id}/cancel`, { reason });
	}
}
