import { getFile } from "#/lib/file-export";
import type { FetchAPI } from "./api";
import type { CustomerRef } from "./customer-api";
import type { StockDocStatus } from "./stock-types";
import type {
	Currency,
	DateString,
	Decimal,
	DocumentEvent,
	Page,
	PageQuery,
	UserRef,
} from "./types";
import type { ItemRef } from "./vendor-api";

export type SoStatus =
	| "DRAFT"
	| "CONFIRMED"
	| "PARTIALLY_DELIVERED"
	| "DELIVERED"
	| "CLOSED"
	| "CANCELLED";

export type SalesOrderRef = {
	id: string;
	so_number: string;
};

export type SalesOrder = SalesOrderRef & {
	customer: CustomerRef;
	customer_po_no: string | null;
	status: SoStatus;
	order_date: DateString;
	expected_delivery_date: DateString | null;
	ship_address: string | null;
	ship_contact: string | null;
	ship_phone: string | null;
	currency: Currency;
	exchange_rate: Decimal;
	subtotal: Decimal;
	shipping_fee: Decimal;
	tax_amount: Decimal;
	discount_amount: Decimal;
	total_amount: Decimal;
	total_amount_vnd: Decimal;
	notes: string | null;
	revision: number;
	line_count: number;
	created_by: UserRef;
	confirmed_by: UserRef | null;
	confirmed_at: string | null;
	closed_by: UserRef | null;
	closed_at: string | null;
	close_reason: string | null;
	cancelled_by: UserRef | null;
	cancelled_at: string | null;
	cancel_reason: string | null;
	created_at: string;
	updated_at: string;
};

export type SalesOrderLine = {
	id: string;
	line_no: number;
	item: ItemRef;
	uom_id: string;
	uom_code: string;
	uom_name: string;
	conversion_factor: Decimal;
	ordered_qty: Decimal;
	ordered_qty_base: Decimal;
	unit_price: Decimal;
	vat_rate_pct: Decimal;
	line_amount: Decimal;
	line_vat_amount: Decimal;
	line_amount_with_vat: Decimal;
	delivered_qty_base: Decimal;
	returned_qty_base: Decimal;
	remaining_qty_base: Decimal;
	notes: string | null;
};

export type SoIssue = {
	id: string;
	issue_number: string;
	status: StockDocStatus;
	issued_at: string;
	posted_at: string | null;
};

export type SalesOrderDetail = SalesOrder & {
	lines: SalesOrderLine[];
	issues: SoIssue[];
	events: DocumentEvent[];
};

export type SoAvailability = {
	line_id: string;
	remaining_qty_base: Decimal;
	available_qty_base: Decimal;
	short_qty_base: Decimal;
};

export type SalesOrderListQuery = PageQuery & {
	status?: SoStatus;
	customer_id?: string;
	item_id?: string;
	date_from?: DateString;
	date_to?: DateString;
};

export type SoLineInput = {
	item_id: string;
	uom_id: string;
	ordered_qty: Decimal;
	unit_price: Decimal;
	vat_rate_pct?: Decimal;
	notes?: string;
};

export type UpdateSoLineInput = Partial<Omit<SoLineInput, "item_id">>;

export type CreateSalesOrderInput = {
	customer_id: string;
	customer_po_no?: string;
	order_date?: DateString;
	expected_delivery_date?: DateString;
	ship_address?: string;
	ship_contact?: string;
	ship_phone?: string;
	currency?: Currency;
	exchange_rate?: Decimal;
	shipping_fee?: Decimal;
	discount_amount?: Decimal;
	notes?: string;
	lines?: SoLineInput[];
};

export type UpdateSalesOrderInput = Partial<
	Omit<CreateSalesOrderInput, "lines" | "expected_delivery_date">
> & {
	expected_delivery_date?: DateString | null;
};

export class SalesOrderApi {
	constructor(private readonly http: FetchAPI) {}

	list(query: SalesOrderListQuery) {
		return this.http.get<Page<SalesOrder>>("", { params: query });
	}

	exportList(query: SalesOrderListQuery) {
		return getFile(this.http, "/export", query);
	}

	get(id: string) {
		return this.http.get<SalesOrderDetail>(`/${id}`);
	}

	availability(id: string) {
		return this.http.get<SoAvailability[]>(`/${id}/availability`);
	}

	create(input: CreateSalesOrderInput) {
		return this.http.post<SalesOrderDetail>("", input);
	}

	update(id: string, revision: number, input: UpdateSalesOrderInput) {
		return this.http.patch<SalesOrderDetail>(`/${id}`, { revision, ...input });
	}

	remove(id: string) {
		return this.http.delete<void>(`/${id}`);
	}

	addLine(id: string, input: SoLineInput) {
		return this.http.post<SalesOrderDetail>(`/${id}/lines`, input);
	}

	updateLine(id: string, lineId: string, input: UpdateSoLineInput) {
		return this.http.patch<SalesOrderDetail>(`/${id}/lines/${lineId}`, input);
	}

	removeLine(id: string, lineId: string) {
		return this.http.delete<void>(`/${id}/lines/${lineId}`);
	}

	reorderLines(id: string, lineIds: string[]) {
		return this.http.put<SalesOrderDetail>(`/${id}/lines/order`, {
			line_ids: lineIds,
		});
	}

	confirm(id: string, revision: number) {
		return this.http.post<SalesOrderDetail>(`/${id}/confirm`, { revision });
	}

	cancel(id: string, reason: string) {
		return this.http.post<SalesOrderDetail>(`/${id}/cancel`, { reason });
	}

	close(id: string, reason: string) {
		return this.http.post<SalesOrderDetail>(`/${id}/close`, { reason });
	}

	reopen(id: string) {
		return this.http.post<SalesOrderDetail>(`/${id}/reopen`);
	}
}
