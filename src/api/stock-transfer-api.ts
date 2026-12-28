import type { FetchAPI } from "./api";
import type {
	ItemRef,
	LotSummary,
	StockBin,
	StockDocHeader,
	StockDocStatus,
} from "./stock-types";
import type { DateString, Decimal, Page, PageQuery } from "./types";

export type StockTransfer = StockDocHeader & {
	transfer_number: string;
	transferred_at: string;
};

export type StockTransferLine = {
	id: string;
	line_no: number;
	item: ItemRef;
	lot: LotSummary;
	from_bin: StockBin;
	to_bin: StockBin;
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

export type StockTransferListQuery = PageQuery & {
	status?: StockDocStatus;
	item_id?: string;
	lot_id?: string;
	location_id?: string;
	date_from?: DateString;
	date_to?: DateString;
};

export type TransferLineInput = {
	lot_id: string;
	from_bin_id: string;
	to_bin_id: string;
	uom_id?: string;
	qty: Decimal;
	notes?: string | null;
};

export type UpdateTransferLineInput = {
	from_bin_id?: string;
	to_bin_id?: string;
	uom_id?: string;
	qty?: Decimal;
	notes?: string;
};

export type CreateStockTransferInput = {
	transferred_at?: string;
	reason?: string | null;
	notes?: string | null;
	lines?: TransferLineInput[];
};

export type UpdateStockTransferInput = {
	transferred_at?: string;
	reason?: string;
	notes?: string;
};

export class StockTransferApi {
	constructor(private readonly http: FetchAPI) {}

	list(query: StockTransferListQuery) {
		return this.http.get<Page<StockTransfer>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<StockTransferDetail>(`/${id}`);
	}

	create(input: CreateStockTransferInput) {
		return this.http.post<StockTransferDetail>("", input);
	}

	update(id: string, input: UpdateStockTransferInput) {
		return this.http.patch<StockTransferDetail>(`/${id}`, input);
	}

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

	reorderLines(id: string, lineIds: string[]) {
		return this.http.put<StockTransferDetail>(`/${id}/lines/order`, {
			line_ids: lineIds,
		});
	}

	post(id: string) {
		return this.http.post<StockTransferDetail>(`/${id}/post`);
	}

	cancel(id: string, reason: string) {
		return this.http.post<StockTransferDetail>(`/${id}/cancel`, { reason });
	}
}
