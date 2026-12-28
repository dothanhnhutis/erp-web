import { getFile } from "#/lib/file-export";
import type { FetchAPI } from "./api";
import type {
	Currency,
	DateString,
	Decimal,
	DocumentEvent,
	Page,
	PageQuery,
	UserRef,
} from "./types";
import type { ItemRef, VendorRef } from "./vendor-api";

export type PoStatus =
	| "DRAFT"
	| "CONFIRMED"
	| "PARTIALLY_RECEIVED"
	| "RECEIVED"
	| "CLOSED"
	| "CANCELLED";

import type { StockDocStatus } from "./stock-types";

export type { StockDocStatus };

export type PurchaseOrder = {
	id: string;
	po_number: string;
	vendor: VendorRef;
	status: PoStatus;
	order_date: DateString;
	expected_delivery_date: DateString | null;
	currency: Currency;
	exchange_rate: Decimal;
	subtotal: Decimal;
	shipping_fee: Decimal;
	tax_amount: Decimal;
	discount_amount: Decimal;
	total_amount: Decimal;
	total_amount_vnd: Decimal;
	notes: string | null;
	created_by: UserRef;
	confirmed_by: UserRef | null;
	confirmed_at: string | null;
	cancelled_by: UserRef | null;
	cancelled_at: string | null;
	cancel_reason: string | null;
	closed_by: UserRef | null;
	closed_at: string | null;
	close_reason: string | null;
	created_at: string;
	updated_at: string;
};

export type PurchaseOrderLine = {
	id: string;
	line_no: number;
	item: ItemRef;
	vendor_item_code: string | null;
	vendor_item_name: string | null;
	uom_id: string;
	uom_code: string;
	uom_name: string;
	conversion_factor: Decimal;
	ordered_qty: Decimal;
	ordered_qty_base: Decimal;
	unit_price: Decimal;
	unit_price_base: Decimal;
	vat_rate_pct: Decimal;
	line_amount: Decimal;
	line_vat_amount: Decimal;
	line_amount_with_vat: Decimal;
	received_qty: Decimal;
	notes: string | null;
	created_at: string;
	updated_at: string;
};

export type PoReceipt = {
	id: string;
	gr_number: string;
	status: StockDocStatus;
	received_at: string;
	posted_at: string | null;
};

export type PurchaseOrderDetail = PurchaseOrder & {
	lines: PurchaseOrderLine[];
	receipts: PoReceipt[];
	events: DocumentEvent[];
};

export type PurchaseOrderListQuery = PageQuery & {
	vendor_id?: string;
	status?: PoStatus;
	item_id?: string;
	order_date_from?: DateString;
	order_date_to?: DateString;
};

export type PoLineInput = {
	item_id: string;
	uom_id: string;
	ordered_qty: Decimal;
	unit_price: Decimal;
	vat_rate_pct?: Decimal;
	notes?: string;
};

export type UpdatePoLineInput = Partial<Omit<PoLineInput, "item_id">>;

export type CreatePurchaseOrderInput = {
	vendor_id: string;
	order_date?: DateString;
	expected_delivery_date?: DateString;
	currency?: Currency;
	exchange_rate?: Decimal;
	shipping_fee?: Decimal;
	discount_amount?: Decimal;
	notes?: string;
	lines?: PoLineInput[];
};

export type UpdatePurchaseOrderInput = Partial<
	Omit<CreatePurchaseOrderInput, "lines" | "expected_delivery_date">
> & {
	expected_delivery_date?: DateString | null;
};

export class PurchaseOrderApi {
	constructor(private readonly http: FetchAPI) {}

	list(query: PurchaseOrderListQuery) {
		return this.http.get<Page<PurchaseOrder>>("", { params: query });
	}

	exportList(query: PurchaseOrderListQuery) {
		return getFile(this.http, "/export", query);
	}

	get(id: string) {
		return this.http.get<PurchaseOrderDetail>(`/${id}`);
	}

	create(input: CreatePurchaseOrderInput) {
		return this.http.post<PurchaseOrderDetail>("", input);
	}

	update(id: string, input: UpdatePurchaseOrderInput) {
		return this.http.patch<PurchaseOrderDetail>(`/${id}`, input);
	}

	remove(id: string) {
		return this.http.delete<void>(`/${id}`);
	}

	addLine(id: string, input: PoLineInput) {
		return this.http.post<PurchaseOrderDetail>(`/${id}/lines`, input);
	}

	updateLine(id: string, lineId: string, input: UpdatePoLineInput) {
		return this.http.patch<PurchaseOrderDetail>(
			`/${id}/lines/${lineId}`,
			input,
		);
	}

	removeLine(id: string, lineId: string) {
		return this.http.delete<void>(`/${id}/lines/${lineId}`);
	}

	reorderLines(id: string, lineIds: string[]) {
		return this.http.put<PurchaseOrderDetail>(`/${id}/lines/order`, {
			line_ids: lineIds,
		});
	}

	confirm(id: string) {
		return this.http.post<PurchaseOrderDetail>(`/${id}/confirm`);
	}

	cancel(id: string, reason: string) {
		return this.http.post<PurchaseOrderDetail>(`/${id}/cancel`, { reason });
	}

	close(id: string, reason: string) {
		return this.http.post<PurchaseOrderDetail>(`/${id}/close`, { reason });
	}

	reopen(id: string) {
		return this.http.post<PurchaseOrderDetail>(`/${id}/reopen`);
	}
}
