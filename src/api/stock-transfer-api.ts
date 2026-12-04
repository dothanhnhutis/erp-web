import type { FetchAPI } from "./api";
import type {
	ItemRef,
	LotSummary,
	StockBin,
	StockDocHeader,
	StockDocStatus,
} from "./stock-types";
import type { DateString, Decimal, Page, PageQuery } from "./types";

/** Phiếu chuyển kho (danh sách + phần đầu của chi tiết) */
export type StockTransfer = StockDocHeader & {
	/** vd `TF2611-0001` */
	transfer_number: string;
	transferred_at: string;
};

export type StockTransferLine = {
	id: string;
	line_no: number;
	item: ItemRef;
	/** Trạng thái QC hiện tại của lô */
	lot: LotSummary;
	from_bin: StockBin;
	to_bin: StockBin;
	/** Đơn vị chuyển; mã / tên / hệ số là bản chụp lúc ghi dòng */
	uom_id: string;
	uom_code: string;
	uom_name: string;
	conversion_factor: Decimal;
	qty: Decimal;
	qty_base: Decimal;
	notes: string | null;
	created_at: string;
	updated_at: string;
};

export type StockTransferDetail = StockTransfer & {
	lines: StockTransferLine[];
};

/** Sort: `status` | `transfer_number` | `transferred_at` | `created_at` | `updated_at` */
export type StockTransferListQuery = PageQuery & {
	status?: StockDocStatus;
	item_id?: string;
	lot_id?: string;
	/** Phiếu có dòng đi hoặc đến kho này */
	location_id?: string;
	date_from?: DateString;
	date_to?: DateString;
};

/** `uom_id` vắng → đơn vị chính của hàng */
export type TransferLineInput = {
	lot_id: string;
	from_bin_id: string;
	to_bin_id: string;
	uom_id?: string;
	qty: Decimal;
	notes?: string | null;
};

/** Không đổi được lô (xoá rồi thêm lại) */
export type UpdateTransferLineInput = {
	from_bin_id?: string;
	to_bin_id?: string;
	uom_id?: string;
	qty?: Decimal;
	notes?: string;
};

export type CreateStockTransferInput = {
	/** Vắng = lúc tạo phiếu; không được sau hiện tại */
	transferred_at?: string;
	reason?: string | null;
	notes?: string | null;
	/** Tối đa 500 dòng mỗi lần gửi */
	lines?: TransferLineInput[];
};

export type UpdateStockTransferInput = {
	transferred_at?: string;
	reason?: string;
	notes?: string;
};

export class StockTransferApi {
	constructor(private readonly http: FetchAPI) {}

	/** STOCK_TRANSFER_VIEW */
	list(query: StockTransferListQuery) {
		return this.http.get<Page<StockTransfer>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<StockTransferDetail>(`/${id}`);
	}

	/** STOCK_TRANSFER_CREATE */
	create(input: CreateStockTransferInput) {
		return this.http.post<StockTransferDetail>("", input);
	}

	/** STOCK_TRANSFER_UPDATE. Chỉ phiếu nháp */
	update(id: string, input: UpdateStockTransferInput) {
		return this.http.patch<StockTransferDetail>(`/${id}`, input);
	}

	/** STOCK_TRANSFER_DELETE. Chỉ phiếu nháp */
	remove(id: string) {
		return this.http.delete<void>(`/${id}`);
	}

	addLine(id: string, input: TransferLineInput) {
		return this.http.post<StockTransferDetail>(`/${id}/lines`, input);
	}

	updateLine(id: string, lineId: string, input: UpdateTransferLineInput) {
		return this.http.patch<StockTransferDetail>(
			`/${id}/lines/${lineId}`,
			input,
		);
	}

	removeLine(id: string, lineId: string) {
		return this.http.delete<void>(`/${id}/lines/${lineId}`);
	}

	/** STOCK_TRANSFER_POST. Vị trí đến không còn hợp trạng thái lô → 422; thiếu tồn → 409 */
	post(id: string) {
		return this.http.post<StockTransferDetail>(`/${id}/post`);
	}

	/** STOCK_TRANSFER_POST. Hàng ở vị trí đến đã bị dùng bớt → 409 */
	cancel(id: string, reason: string) {
		return this.http.post<StockTransferDetail>(`/${id}/cancel`, { reason });
	}
}
