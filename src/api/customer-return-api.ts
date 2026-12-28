import type { FetchAPI } from "./api";
import type { CustomerRef } from "./customer-api";
import type { SalesOrderRef } from "./sales-order-api";
import type {
	ItemRef,
	LotSummary,
	StockBin,
	StockDocStatus,
	UserRef,
} from "./stock-types";
import type { DateString, Decimal, Page, PageQuery } from "./types";

export type ReturnDecision = "PENDING" | "ACCEPTED" | "REJECTED";

export type IssueRef = {
	id: string;
	issue_number: string;
};

export type CustomerReturn = {
	id: string;
	return_number: string;
	customer: CustomerRef;
	issue: IssueRef;
	sales_order: SalesOrderRef | null;
	returned_at: string;
	reason: string;
	notes: string | null;
	status: StockDocStatus;
	revision: number;
	qc_pending_count: number;
	line_count: number;
	created_by: UserRef;
	posted_by: UserRef | null;
	posted_at: string | null;
	cancelled_by: UserRef | null;
	cancelled_at: string | null;
	cancel_reason: string | null;
	created_at: string;
	updated_at: string;
};

export type CustomerReturnLine = {
	id: string;
	line_no: number;
	issue_line_id: string;
	item: ItemRef;
	lot: LotSummary;
	bin: StockBin;
	uom_id: string;
	uom_code: string;
	uom_name: string;
	conversion_factor: Decimal;
	qty: Decimal;
	qty_base: Decimal;
	notes: string | null;
	decision: ReturnDecision | null;
	decided_by: UserRef | null;
	decided_at: string | null;
	decision_notes: string | null;
};

export type CustomerReturnDetail = CustomerReturn & {
	lines: CustomerReturnLine[];
};

export type ReturnableLine = {
	issue_line_id: string;
	line_no: number;
	item: ItemRef;
	lot: LotSummary;
	uom_id: string;
	uom_code: string;
	uom_name: string;
	conversion_factor: Decimal;
	qty: Decimal;
	qty_base: Decimal;
	returned_qty_base: Decimal;
	returnable_qty_base: Decimal;
};

export type CustomerReturnListQuery = PageQuery & {
	status?: StockDocStatus;
	customer_id?: string;
	sales_order_id?: string;
	issue_id?: string;
	lot_id?: string;
	qc_pending?: boolean;
	date_from?: DateString;
	date_to?: DateString;
};

export type ReturnLineInput = {
	issue_line_id: string;
	storage_bin_id: string;
	uom_id?: string;
	qty: Decimal;
	notes?: string | null;
};

export type UpdateReturnLineInput = {
	storage_bin_id?: string;
	uom_id?: string;
	qty?: Decimal;
	notes?: string;
};

export type CreateCustomerReturnInput = {
	issue_id: string;
	returned_at?: string;
	reason: string;
	notes?: string | null;
	lines?: ReturnLineInput[];
};

export type UpdateCustomerReturnInput = {
	returned_at?: string;
	reason?: string;
	notes?: string;
};

export type DecideReturnLineInput = {
	decision: Exclude<ReturnDecision, "PENDING">;
	notes?: string;
};

export class CustomerReturnApi {
	constructor(private readonly http: FetchAPI) {}

	list(query: CustomerReturnListQuery) {
		return this.http.get<Page<CustomerReturn>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<CustomerReturnDetail>(`/${id}`);
	}

	returnable(issueId: string) {
		return this.http.get<ReturnableLine[]>("/returnable", {
			params: { issue_id: issueId },
		});
	}

	create(input: CreateCustomerReturnInput) {
		return this.http.post<CustomerReturnDetail>("", input);
	}

	update(id: string, revision: number, input: UpdateCustomerReturnInput) {
		return this.http.patch<CustomerReturnDetail>(`/${id}`, {
			revision,
			...input,
		});
	}

	remove(id: string) {
		return this.http.delete<void>(`/${id}`);
	}

	addLine(id: string, input: ReturnLineInput) {
		return this.http.post<CustomerReturnDetail>(`/${id}/lines`, input);
	}

	updateLine(id: string, lineId: string, input: UpdateReturnLineInput) {
		return this.http.patch<CustomerReturnDetail>(
			`/${id}/lines/${lineId}`,
			input,
		);
	}

	removeLine(id: string, lineId: string) {
		return this.http.delete<void>(`/${id}/lines/${lineId}`);
	}

	reorderLines(id: string, lineIds: string[]) {
		return this.http.put<CustomerReturnDetail>(`/${id}/lines/order`, {
			line_ids: lineIds,
		});
	}

	decideLine(id: string, lineId: string, input: DecideReturnLineInput) {
		return this.http.post<CustomerReturnDetail>(
			`/${id}/lines/${lineId}/decision`,
			input,
		);
	}

	post(id: string, revision: number) {
		return this.http.post<CustomerReturnDetail>(`/${id}/post`, { revision });
	}

	cancel(id: string, reason: string) {
		return this.http.post<CustomerReturnDetail>(`/${id}/cancel`, { reason });
	}
}
