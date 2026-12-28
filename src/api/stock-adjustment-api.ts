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

export type StockAdjustment = StockDocHeader & {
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
	qty_delta_base: Decimal;
	notes: string | null;
	created_at: string;
	updated_at: string;
};

export type StockAdjustmentDetail = StockAdjustment & {
	lines: StockAdjustmentLine[];
};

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
	qty_delta_base: Decimal;
	notes?: string | null;
};

export type UpdateAdjustmentLineInput = {
	qty_delta_base?: Decimal;
	notes?: string;
};

export type CreateStockAdjustmentInput = {
	adjusted_at?: string;
	reason_code: AdjustmentReason;
	reason?: string | null;
	notes?: string | null;
	lines?: AdjustmentLineInput[];
};

export type UpdateStockAdjustmentInput = {
	adjusted_at?: string;
	reason_code?: AdjustmentReason;
	reason?: string;
	notes?: string;
};

export class StockAdjustmentApi {
	constructor(private readonly http: FetchAPI) {}

	list(query: StockAdjustmentListQuery) {
		return this.http.get<Page<StockAdjustment>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<StockAdjustmentDetail>(`/${id}`);
	}

	create(input: CreateStockAdjustmentInput) {
		return this.http.post<StockAdjustmentDetail>("", input);
	}

	update(id: string, input: UpdateStockAdjustmentInput) {
		return this.http.patch<StockAdjustmentDetail>(`/${id}`, input);
	}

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

	reorderLines(id: string, lineIds: string[]) {
		return this.http.put<StockAdjustmentDetail>(`/${id}/lines/order`, {
			line_ids: lineIds,
		});
	}

	post(id: string) {
		return this.http.post<StockAdjustmentDetail>(`/${id}/post`);
	}

	cancel(id: string, reason: string) {
		return this.http.post<StockAdjustmentDetail>(`/${id}/cancel`, { reason });
	}
}
