import type { FetchAPI } from "./api";
import type { CustomerRef } from "./customer-api";
import type { SalesOrderRef } from "./sales-order-api";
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

export type ProductionOrderRef = {
	id: string;
	order_number: string;
	batch_no: string;
};

export type StockIssue = StockDocHeader & {
	issue_number: string;
	issue_type: IssueType;
	production_order: ProductionOrderRef | null;
	vendor: VendorRef | null;
	customer: CustomerRef | null;
	sales_order: SalesOrderRef | null;
	ship_address: string | null;
	counterparty: string | null;
	issued_at: string;
};

export type StockIssueLine = {
	id: string;
	line_no: number;
	item: ItemRef;
	lot: LotSummary;
	bin: StockBin;
	uom_id: string;
	uom_code: string;
	uom_name: string;
	conversion_factor: Decimal;
	qty: Decimal;
	qty_base: Decimal;
	planned_qty: Decimal;
	material_id: string | null;
	sales_order_line_id: string | null;
	weighed_by: UserRef | null;
	weighed_at: string | null;
	verified_by: UserRef | null;
	verified_at: string | null;
	notes: string | null;
	created_at: string;
	updated_at: string;
};

export type StockIssueDetail = StockIssue & { lines: StockIssueLine[] };

export type StockIssueListQuery = PageQuery & {
	status?: StockDocStatus;
	issue_type?: IssueType;
	vendor_id?: string;
	production_order_id?: string;
	customer_id?: string;
	sales_order_id?: string;
	item_id?: string;
	lot_id?: string;
	location_id?: string;
	date_from?: DateString;
	date_to?: DateString;
};

export type IssueLineInput = {
	item_id: string;
	lot_id?: string;
	storage_bin_id?: string;
	location_id?: string;
	uom_id?: string;
	qty: Decimal;
	material_id?: string;
	sales_order_line_id?: string;
	notes?: string | null;
};

export type UpdateIssueLineInput = {
	uom_id?: string;
	qty?: Decimal;
	notes?: string;
};

export type CreateStockIssueInput = {
	issue_type: IssueType;
	production_order_id?: string;
	vendor_id?: string;
	customer_id?: string;
	sales_order_id?: string;
	ship_address?: string | null;
	counterparty?: string | null;
	issued_at?: string;
	reason?: string | null;
	notes?: string | null;
	lines?: IssueLineInput[];
};

export type UpdateStockIssueInput = {
	vendor_id?: string | null;
	customer_id?: string;
	ship_address?: string;
	counterparty?: string;
	issued_at?: string;
	reason?: string;
	notes?: string;
};

export class StockIssueApi {
	constructor(private readonly http: FetchAPI) {}

	list(query: StockIssueListQuery) {
		return this.http.get<Page<StockIssue>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<StockIssueDetail>(`/${id}`);
	}

	create(input: CreateStockIssueInput) {
		return this.http.post<StockIssueDetail>("", input);
	}

	update(id: string, input: UpdateStockIssueInput) {
		return this.http.patch<StockIssueDetail>(`/${id}`, input);
	}

	remove(id: string) {
		return this.http.delete<void>(`/${id}`);
	}

	addLine(id: string, input: IssueLineInput) {
		return this.http.post<StockIssueDetail>(`/${id}/lines`, input);
	}

	updateLine(id: string, lineId: string, input: UpdateIssueLineInput) {
		return this.http.patch<StockIssueDetail>(`/${id}/lines/${lineId}`, input);
	}

	removeLine(id: string, lineId: string) {
		return this.http.delete<void>(`/${id}/lines/${lineId}`);
	}

	addLines(id: string, lines: IssueLineInput[]) {
		return this.http.post<StockIssueDetail>(`/${id}/lines/bulk`, { lines });
	}

	weighLine(id: string, lineId: string, qty: Decimal) {
		return this.http.post<StockIssueDetail>(`/${id}/lines/${lineId}/weigh`, {
			qty,
		});
	}

	verifyLine(id: string, lineId: string) {
		return this.http.post<StockIssueDetail>(`/${id}/lines/${lineId}/verify`);
	}

	post(id: string) {
		return this.http.post<StockIssueDetail>(`/${id}/post`);
	}

	cancel(id: string, reason: string) {
		return this.http.post<StockIssueDetail>(`/${id}/cancel`, { reason });
	}
}
