import type { FetchAPI } from "./api";
import type { CustomerRef } from "./customer-api";
import type { SalesOrderRef } from "./sales-order-api";
import type {
	IssueType,
	ItemRef,
	LotSummary,
	PartialDate,
	StockBin,
	StockDocHeader,
	StockDocStatus,
	UserRef,
	VendorRef,
} from "./stock-types";
import type { Currency, DateString, Decimal, Page, PageQuery } from "./types";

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
	delivery: DeliveryBrief | null;
	weighing_closed_at: string | null;
};

export type DeliveryStatus = "PENDING" | "RECEIVED" | "PROBLEM";

export type DeliveryBrief = {
	status: DeliveryStatus;
	receiver_name: string | null;
	confirmed_at: string | null;
};

export type DeliveryNoteLine = {
	line_no: number;
	item_code: string;
	item_name: string;
	lot_code: string;
	market_lot_code: string | null;
	mfg_date: PartialDate | null;
	expiry_date: PartialDate | null;
	uom_code: string;
	uom_name: string;
	qty: Decimal;
	unit_price: Decimal | null;
	vat_rate_pct: Decimal | null;
	amount: Decimal | null;
	vat_amount: Decimal | null;
};

export type DeliveryNote = {
	company: { name: string; address: string; tax_code: string; phone: string };
	issue_id: string;
	issue_number: string;
	status: StockDocStatus;
	issued_at: string;
	customer: {
		code: string;
		name: string;
		address: string | null;
		tax_code: string | null;
		phone: string | null;
		contact_name: string | null;
	} | null;
	counterparty: string | null;
	ship_address: string | null;
	notes: string | null;
	sales_order: {
		id: string;
		so_number: string;
		customer_po_no: string | null;
		currency: Currency;
		ship_contact: string | null;
		ship_phone: string | null;
	} | null;
	warehouses: string[];
	created_by: string;
	lines: DeliveryNoteLine[];
	total_qty: Decimal;
	total_amount: Decimal;
	total_vat_amount: Decimal;
	total_with_vat: Decimal;
	confirmation: {
		token: string;
		url: string | null;
		status: DeliveryStatus;
		receiver_name: string | null;
		receiver_phone: string | null;
		note: string | null;
		confirmed_at: string | null;
	} | null;
};

export type ExpiredUse = {
	reason: string;
	expiry_date: PartialDate | null;
	allowed_by: UserRef;
	allowed_at: string;
};

export type LineSubstitute = {
	for_item_code: string;
	for_item_name: string;
	for_uom_code: string;
	for_qty_base: Decimal;
	reason: string;
	allowed_by: UserRef | null;
	allowed_at: string | null;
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
	expired_use: ExpiredUse | null;
	needs_expired_use: boolean;
	substitute: LineSubstitute | null;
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
	delivery_status?: DeliveryStatus;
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
	substitute?: { for_qty_base: Decimal; reason: string };
};

export type UpdateIssueLineInput = {
	uom_id?: string;
	qty?: Decimal;
	notes?: string;
	substitute_for_qty?: Decimal;
	substitute_reason?: string;
};

export type WeighLineInput = { qty: Decimal; uom_id?: string };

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

	deliveryNote(id: string) {
		return this.http.get<DeliveryNote>(`/${id}/delivery-note`);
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

	reorderLines(id: string, lineIds: string[]) {
		return this.http.put<StockIssueDetail>(`/${id}/lines/order`, {
			line_ids: lineIds,
		});
	}

	addLines(id: string, lines: IssueLineInput[]) {
		return this.http.post<StockIssueDetail>(`/${id}/lines/bulk`, { lines });
	}

	weighLine(id: string, lineId: string, input: WeighLineInput) {
		return this.http.post<StockIssueDetail>(
			`/${id}/lines/${lineId}/weigh`,
			input,
		);
	}

	verifyLine(id: string, lineId: string) {
		return this.http.post<StockIssueDetail>(`/${id}/lines/${lineId}/verify`);
	}

	allowExpiredLine(id: string, lineId: string, reason: string) {
		return this.http.post<StockIssueDetail>(
			`/${id}/lines/${lineId}/allow-expired`,
			{ reason },
		);
	}

	allowSubstituteLine(id: string, lineId: string) {
		return this.http.post<StockIssueDetail>(
			`/${id}/lines/${lineId}/allow-substitute`,
		);
	}

	post(id: string) {
		return this.http.post<StockIssueDetail>(`/${id}/post`);
	}

	cancel(id: string, reason: string) {
		return this.http.post<StockIssueDetail>(`/${id}/cancel`, { reason });
	}
}
