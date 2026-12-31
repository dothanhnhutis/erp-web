import type { FetchAPI } from "./api";
import type {
	DownloadUrl,
	FileInfo,
	IssueType,
	ItemRef,
	LotSummary,
	MovementType,
	StockDocRef,
	StockDocStatus,
	UserRef,
	VendorRef,
} from "./stock-types";
import type {
	Currency,
	DateString,
	Decimal,
	DocumentEvent,
	Page,
	PageQuery,
} from "./types";

export type InvoiceStatus =
	| "DRAFT"
	| "PENDING_APPROVAL"
	| "POSTED"
	| "CANCELLED";

export type InvoicePaymentStatus = "UNPAID" | "PARTIAL" | "PAID";

export type MatchStatus = "MATCHED" | "VARIANCE";

export type InvoiceLineType = "GOODS" | "FREIGHT" | "OTHER";

export type VendorInvoice = {
	id: string;
	invoice_number: string;
	vendor: VendorRef;
	series: string | null;
	number: string;
	invoice_date: DateString;
	received_date: DateString | null;
	due_date: DateString | null;
	currency: Currency;
	exchange_rate: Decimal;
	subtotal: Decimal;
	tax_amount: Decimal;
	total_amount: Decimal;
	total_amount_vnd: Decimal;
	paid_amount: Decimal | null;
	outstanding_amount: Decimal | null;
	payment_status: InvoicePaymentStatus | null;
	invoice_file: FileInfo | null;
	xml_file: FileInfo | null;
	status: InvoiceStatus;
	match_status: MatchStatus | null;
	notes: string | null;
	line_count: number;
	gr_numbers: string[];
	created_by: UserRef;
	submitted_by: UserRef | null;
	submitted_at: string | null;
	approved_by: UserRef | null;
	approved_at: string | null;
	rejected_by: UserRef | null;
	rejected_at: string | null;
	reject_reason: string | null;
	posted_by: UserRef | null;
	posted_at: string | null;
	cancelled_by: UserRef | null;
	cancelled_at: string | null;
	cancel_reason: string | null;
	created_at: string;
	updated_at: string;
};

export type InvoiceGrLine = {
	id: string;
	gr_id: string;
	gr_number: string;
	gr_status: StockDocStatus;
	line_no: number;
	received_qty: Decimal;
	unit_cost: Decimal;
	lot_id: string | null;
	lot_code: string | null;
	po_number: string | null;
	po_unit_price: Decimal | null;
};

export type VendorInvoiceLine = {
	id: string;
	line_no: number;
	line_type: InvoiceLineType;
	gr_line: InvoiceGrLine | null;
	item: ItemRef | null;
	uom_code: string | null;
	uom_name: string | null;
	conversion_factor: Decimal | null;
	description: string | null;
	qty: Decimal;
	qty_base: Decimal | null;
	unit_price: Decimal;
	vat_rate_pct: Decimal;
	line_amount: Decimal;
	line_vat_amount: Decimal;
	notes: string | null;
	created_at: string;
	updated_at: string;
};

export type XmlLineKind = "GOODS" | "PROMOTION" | "DISCOUNT" | "NOTE";

export type XmlLine = {
	line_no: number;
	kind: XmlLineKind;
	code: string | null;
	name: string | null;
	uom: string | null;
	qty: Decimal | null;
	unit_price: Decimal | null;
	amount: Decimal | null;
	vat_rate_pct: Decimal | null;
};

export type XmlIssueCode =
	| "SELLER_TAX_CODE"
	| "SERIES"
	| "NUMBER"
	| "INVOICE_DATE"
	| "CURRENCY"
	| "LINE_PRICE"
	| "LINE_VAT"
	| "LINE_QTY"
	| "LINE_UNMATCHED"
	| "XML_LINE_UNMATCHED"
	| "TOTAL";

export type XmlIssue = {
	code: XmlIssueCode;
	blocking: boolean;
	line_no: number | null;
	invoice: string | null;
	xml: string | null;
};

export type XmlMapping = { line_id: string; xml_line_no: number };

export type InvoiceXmlCheck = {
	blocked: boolean;
	seller_name: string | null;
	seller_tax_code: string | null;
	series: string | null;
	number: string;
	invoice_date: DateString | null;
	currency: string | null;
	subtotal: Decimal | null;
	tax_amount: Decimal | null;
	total_amount: Decimal;
	lines: XmlLine[];
	suggestions: XmlMapping[];
	issues: XmlIssue[];
};

export type VendorInvoiceDetail = VendorInvoice & {
	lines: VendorInvoiceLine[];
	events: DocumentEvent[];
	xml_check: InvoiceXmlCheck | null;
};

export type VendorInvoiceListQuery = PageQuery & {
	status?: InvoiceStatus;
	match_status?: MatchStatus;
	vendor_id?: string;
	gr_id?: string;
	item_id?: string;
	date_from?: DateString;
	date_to?: DateString;
	payment_status?: InvoicePaymentStatus;
	overdue?: boolean;
};

export type InvoiceLineInput = {
	gr_line_id?: string;
	line_type?: Exclude<InvoiceLineType, "GOODS">;
	description?: string;
	qty: Decimal;
	unit_price?: Decimal;
	vat_rate_pct?: Decimal;
	notes?: string | null;
};

export type UpdateInvoiceLineInput = {
	qty?: Decimal;
	unit_price?: Decimal;
	vat_rate_pct?: Decimal;
	description?: string;
	notes?: string;
};

export type CreateVendorInvoiceInput = {
	vendor_id: string;
	series?: string | null;
	number: string;
	invoice_date: DateString;
	received_date?: DateString | null;
	due_date?: DateString | null;
	currency?: Currency;
	exchange_rate?: Decimal;
	notes?: string | null;
	gr_ids?: string[];
	lines?: InvoiceLineInput[];
};

export type UpdateVendorInvoiceInput = {
	series?: string;
	number?: string;
	invoice_date?: DateString;
	received_date?: DateString | null;
	due_date?: DateString | null;
	currency?: Currency;
	exchange_rate?: Decimal;
	notes?: string;
};

export type MatchIssue =
	| { code: "GR_NOT_POSTED"; blocking: boolean; gr_status: StockDocStatus }
	| { code: "OTHER_VENDOR"; blocking: boolean }
	| { code: "NOT_FROM_PO"; blocking: boolean }
	| { code: "CURRENCY_MISMATCH"; blocking: boolean; gr_currency: Currency }
	| { code: "OVER_INVOICED"; blocking: boolean; remaining: Decimal }
	| {
			code: "PRICE_VARIANCE";
			blocking: boolean;
			gr_price: Decimal;
			invoice_price: Decimal;
			diff_pct: Decimal | null;
	  }
	| {
			code: "PO_PRICE_VARIANCE";
			blocking: boolean;
			po_price: Decimal;
			invoice_price: Decimal;
			diff_pct: Decimal | null;
	  }
	| {
			code: "QTY_OVER_ORDERED";
			blocking: boolean;
			ordered_qty_base: Decimal;
			invoiced_qty_base: Decimal;
	  };

export type MatchPoLine = {
	po_id: string;
	po_number: string;
	line_no: number;
	ordered_qty: Decimal;
	ordered_qty_base: Decimal;
	unit_price: Decimal;
	uom_code: string;
};

export type MatchLine = {
	line_id: string;
	line_no: number;
	item: ItemRef;
	uom_code: string;
	po_line: MatchPoLine | null;
	gr_line: InvoiceGrLine;
	gr_currency: Currency;
	invoiced_elsewhere_qty: Decimal;
	qty: Decimal;
	unit_price: Decimal;
	price_diff_pct: Decimal | null;
	po_price_diff_pct: Decimal | null;
	blocked: boolean;
	has_variance: boolean;
	issues: MatchIssue[];
};

export type InvoiceMatch = {
	match_status: MatchStatus;
	blocked: boolean;
	lines: MatchLine[];
};

export type UninvoicedLine = {
	gr_line_id: string;
	gr_id: string;
	gr_number: string;
	received_at: string;
	vendor: VendorRef;
	po_number: string;
	po_unit_price: Decimal;
	line_no: number;
	item: ItemRef;
	uom_code: string;
	received_qty: Decimal;
	invoiced_qty: Decimal;
	remaining_qty: Decimal;
	unit_cost: Decimal;
	currency: Currency;
	lot_code: string | null;
};

export type UninvoicedQuery = Omit<PageQuery, "sort"> & {
	vendor_id?: string;
	gr_id?: string;
};

export type CostInvoiceRef = {
	id: string;
	invoice_number: string;
	vendor: VendorRef;
	series: string | null;
	number: string;
};

export type CostAdjustment = {
	id: string;
	lot: LotSummary;
	item: ItemRef;
	invoice: CostInvoiceRef;
	reverses_adjustment_id: string | null;
	adjusted_at: string;
	lot_qty_base: Decimal;
	amount_vnd: Decimal;
	unit_cost_delta_vnd: Decimal;
	old_unit_cost_vnd: Decimal;
	new_unit_cost_vnd: Decimal;
	remaining_qty_base: Decimal;
	remaining_value_vnd: Decimal;
	consumed_qty_base: Decimal;
	consumed_value_vnd: Decimal;
	created_by: UserRef;
};

export type CostConsumption = {
	document: StockDocRef;
	movement_type: MovementType;
	issue_type: IssueType | null;
	production_order: {
		id: string;
		order_number: string;
		batch_no: string;
	} | null;
	qty_base: Decimal;
	value_vnd: Decimal;
};

export type CostAdjustmentDetail = CostAdjustment & {
	consumption: CostConsumption[];
};

export type CostAdjustmentListQuery = Omit<PageQuery, "sort" | "q"> & {
	lot_id?: string;
	item_id?: string;
	invoice_id?: string;
	vendor_id?: string;
	date_from?: DateString;
	date_to?: DateString;
};

export class VendorInvoiceApi {
	constructor(
		private readonly http: FetchAPI,
		private readonly receipts: FetchAPI,
	) {}

	list(query: VendorInvoiceListQuery) {
		return this.http.get<Page<VendorInvoice>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<VendorInvoiceDetail>(`/${id}`);
	}

	match(id: string) {
		return this.http.get<InvoiceMatch>(`/${id}/match`);
	}

	uninvoiced(query: UninvoicedQuery) {
		return this.receipts.get<Page<UninvoicedLine>>("/uninvoiced", {
			params: query,
		});
	}

	create(input: CreateVendorInvoiceInput) {
		return this.http.post<VendorInvoiceDetail>("", input);
	}

	update(id: string, input: UpdateVendorInvoiceInput) {
		return this.http.patch<VendorInvoiceDetail>(`/${id}`, input);
	}

	remove(id: string) {
		return this.http.delete<void>(`/${id}`);
	}

	addLine(id: string, input: InvoiceLineInput) {
		return this.http.post<VendorInvoiceDetail>(`/${id}/lines`, input);
	}

	updateLine(id: string, lineId: string, input: UpdateInvoiceLineInput) {
		return this.http.patch<VendorInvoiceDetail>(
			`/${id}/lines/${lineId}`,
			input,
		);
	}

	removeLine(id: string, lineId: string) {
		return this.http.delete<void>(`/${id}/lines/${lineId}`);
	}

	reorderLines(id: string, lineIds: string[]) {
		return this.http.put<VendorInvoiceDetail>(`/${id}/lines/order`, {
			line_ids: lineIds,
		});
	}

	applyXml(id: string, lines: XmlMapping[]) {
		return this.http.post<VendorInvoiceDetail>(`/${id}/apply-xml`, { lines });
	}

	post(id: string) {
		return this.http.post<VendorInvoiceDetail>(`/${id}/post`);
	}

	approve(id: string) {
		return this.http.post<VendorInvoiceDetail>(`/${id}/approve`);
	}

	reject(id: string, reason: string) {
		return this.http.post<VendorInvoiceDetail>(`/${id}/reject`, { reason });
	}

	cancel(id: string, reason: string) {
		return this.http.post<VendorInvoiceDetail>(`/${id}/cancel`, { reason });
	}

	uploadInvoiceFile(id: string, file: File) {
		return this.http.put<VendorInvoiceDetail>(
			`/${id}/invoice-file`,
			fileForm(file),
		);
	}

	downloadInvoiceFile(id: string) {
		return this.http.get<DownloadUrl>(`/${id}/invoice-file`);
	}

	removeInvoiceFile(id: string) {
		return this.http.delete<VendorInvoiceDetail>(`/${id}/invoice-file`);
	}

	uploadXmlFile(id: string, file: File) {
		return this.http.put<VendorInvoiceDetail>(
			`/${id}/xml-file`,
			fileForm(file),
		);
	}

	downloadXmlFile(id: string) {
		return this.http.get<DownloadUrl>(`/${id}/xml-file`);
	}

	removeXmlFile(id: string) {
		return this.http.delete<VendorInvoiceDetail>(`/${id}/xml-file`);
	}
}

function fileForm(file: File) {
	const form = new FormData();
	form.append("file", file);
	return form;
}

export class CostAdjustmentApi {
	constructor(private readonly http: FetchAPI) {}

	list(query: CostAdjustmentListQuery) {
		return this.http.get<Page<CostAdjustment>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<CostAdjustmentDetail>(`/${id}`);
	}
}
