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

export type StockOpening = {
	id: string;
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
	lot_code: string | null;
	vendor_lot: VendorLotRef | null;
	lot_status: LotStatus;
	unit_cost_vnd: Decimal;
	value_vnd: Decimal;
	lot: { id: string; lot_code: string } | null;
	package_count: number | null;
	notes: string | null;
	created_at: string;
	updated_at: string;
};

export type StockOpeningDetail = StockOpening & { lines: StockOpeningLine[] };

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
	lot_code?: string | null;
	vendor_lot_id?: string | null;
	lot_status?: LotStatus;
	unit_cost_vnd: Decimal;
	package_count?: number | null;
	notes?: string | null;
};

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

	list(query: StockOpeningListQuery) {
		return this.http.get<Page<StockOpening>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<StockOpeningDetail>(`/${id}`);
	}

	create(input: CreateStockOpeningInput) {
		return this.http.post<StockOpeningDetail>("", input);
	}

	update(id: string, input: UpdateStockOpeningInput) {
		return this.http.patch<StockOpeningDetail>(`/${id}`, input);
	}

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

	reorderLines(id: string, lineIds: string[]) {
		return this.http.put<StockOpeningDetail>(`/${id}/lines/order`, {
			line_ids: lineIds,
		});
	}

	post(id: string) {
		return this.http.post<StockOpeningDetail>(`/${id}/post`);
	}

	cancel(id: string, reason: string) {
		return this.http.post<StockOpeningDetail>(`/${id}/cancel`, { reason });
	}
}
