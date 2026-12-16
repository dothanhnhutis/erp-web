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

export type StockCount = StockDocAudit & {
	id: string;
	count_number: string;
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
	revision: number;
	item: ItemRef;
	lot: LotSummary;
	bin: StockBin;
	system_qty_base: Decimal | null;
	counted_qty_base: Decimal | null;
	diff_qty_base: Decimal | null;
	counted_at: string | null;
	counted_by: UserRef | null;
	notes: string | null;
	created_at: string;
	updated_at: string;
};

export type StockCountDetail = StockCount & { lines: StockCountLine[] };

export type StockCountListQuery = PageQuery & {
	status?: CountStatus;
	location_id?: string;
	zone_id?: string;
	date_from?: DateString;
	date_to?: DateString;
};

export type CreateStockCountInput = {
	location_id: string;
	zone_id?: string;
	storage_bin_id?: string;
	notes?: string | null;
};

export type UpdateStockCountInput = {
	location_id?: string;
	zone_id?: string;
	storage_bin_id?: string;
	notes?: string;
};

export type UpdateCountLineInput = {
	revision: number;
	counted_qty_base?: Decimal;
	notes?: string;
};

export type AddCountLineInput = {
	lot_id: string;
	storage_bin_id: string;
	counted_qty_base: Decimal;
	notes?: string | null;
	package_code?: string;
};

export type ScanCountPackageInput = {
	package_code: string;
	storage_bin_id?: string;
};

export type StockCountScan = {
	line_id: string;
	line_no: number;
	package_code: string;
	qty_base: Decimal;
	counted_qty_base: Decimal;
	count: StockCountDetail;
};

export class StockCountApi {
	constructor(private readonly http: FetchAPI) {}

	list(query: StockCountListQuery) {
		return this.http.get<Page<StockCount>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<StockCountDetail>(`/${id}`);
	}

	create(input: CreateStockCountInput) {
		return this.http.post<StockCountDetail>("", input);
	}

	update(id: string, input: UpdateStockCountInput) {
		return this.http.patch<StockCountDetail>(`/${id}`, input);
	}

	remove(id: string) {
		return this.http.delete<void>(`/${id}`);
	}

	start(id: string) {
		return this.http.post<StockCountDetail>(`/${id}/start`);
	}

	addLine(id: string, input: AddCountLineInput) {
		return this.http.post<StockCountDetail>(`/${id}/lines`, input);
	}

	updateLine(id: string, lineId: string, input: UpdateCountLineInput) {
		return this.http.patch<StockCountDetail>(`/${id}/lines/${lineId}`, input);
	}

	scanPackage(id: string, input: ScanCountPackageInput) {
		return this.http.post<StockCountScan>(`/${id}/scans`, input);
	}

	post(id: string) {
		return this.http.post<StockCountDetail>(`/${id}/post`);
	}

	cancel(id: string, reason: string) {
		return this.http.post<StockCountDetail>(`/${id}/cancel`, { reason });
	}
}
