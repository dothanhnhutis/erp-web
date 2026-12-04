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
import type { Currency, DateString, Decimal, Page, PageQuery } from "./types";

/**
 * Nháp → (Chờ duyệt khi lệch so với phiếu nhập / PO) → Đã ghi sổ → Đã huỷ.
 * Bị trả lại thì về Nháp.
 */
export type InvoiceStatus =
	| "DRAFT"
	| "PENDING_APPROVAL"
	| "POSTED"
	| "CANCELLED";

/** Kết quả đối chiếu lần gửi ghi sổ gần nhất */
export type MatchStatus = "MATCHED" | "VARIANCE";

/** GOODS: hàng theo dòng phiếu nhập. FREIGHT: phí vào giá vốn. OTHER: phí không vào giá vốn */
export type InvoiceLineType = "GOODS" | "FREIGHT" | "OTHER";

/** Phần đầu hoá đơn NCC (danh sách + chi tiết). Tiền theo `currency` của hoá đơn */
export type VendorInvoice = {
	id: string;
	/** Số nội bộ, vd `VI2612-0001` */
	invoice_number: string;
	vendor: VendorRef;
	/** Ký hiệu hoá đơn (vd `1C26TAA`) */
	series: string | null;
	/** Số hoá đơn của NCC */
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

/** Dòng phiếu nhập mà dòng hàng của hoá đơn trỏ tới */
export type InvoiceGrLine = {
	id: string;
	gr_id: string;
	gr_number: string;
	gr_status: StockDocStatus;
	line_no: number;
	/** Theo đơn vị nhận */
	received_qty: Decimal;
	/** Đơn giá phiếu nhập (đơn vị nhận, tiền của phiếu nhập) */
	unit_cost: Decimal;
	lot_id: string | null;
	lot_code: string | null;
	po_number: string | null;
};

export type VendorInvoiceLine = {
	id: string;
	line_no: number;
	line_type: InvoiceLineType;
	/** Dòng hàng: dòng phiếu nhập + hàng + đơn vị nhận */
	gr_line: InvoiceGrLine | null;
	item: ItemRef | null;
	uom_code: string | null;
	uom_name: string | null;
	conversion_factor: Decimal | null;
	/** Dòng phí: nội dung */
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

export type VendorInvoiceDetail = VendorInvoice & {
	lines: VendorInvoiceLine[];
};

/** Sort: `status` | `vendor_code` | `due_date` | `invoice_number` | `invoice_date` | `created_at` | `updated_at` */
export type VendorInvoiceListQuery = PageQuery & {
	status?: InvoiceStatus;
	match_status?: MatchStatus;
	vendor_id?: string;
	/** Hoá đơn có dòng thuộc phiếu nhập này */
	gr_id?: string;
	item_id?: string;
	/** Theo ngày hoá đơn */
	date_from?: DateString;
	date_to?: DateString;
};

/**
 * Dòng hàng: chỉ `gr_line_id` (+ `qty`, `unit_price` vắng = đơn giá phiếu nhập,
 * `vat_rate_pct` vắng = VAT dòng PO). Dòng phí: `line_type` FREIGHT | OTHER + `description` + `unit_price`.
 */
export type InvoiceLineInput = {
	gr_line_id?: string;
	line_type?: Exclude<InvoiceLineType, "GOODS">;
	description?: string;
	qty: Decimal;
	unit_price?: Decimal;
	vat_rate_pct?: Decimal;
	notes?: string | null;
};

/** Không đổi được dòng phiếu nhập / loại dòng. `description` chỉ dòng phí */
export type UpdateInvoiceLineInput = {
	qty?: Decimal;
	unit_price?: Decimal;
	vat_rate_pct?: Decimal;
	description?: string;
	notes?: string;
};

/**
 * `gr_ids` → điền sẵn phần chưa lập hoá đơn của các phiếu nhập (tối đa 50, không gửi kèm `lines`).
 * `currency` vắng → theo các phiếu nhập (không có phiếu thì VND). USD cần `exchange_rate`.
 */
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

/**
 * Nháp: mọi trường (đổi `currency` khi chưa có dòng). Chờ duyệt / đã ghi sổ: chỉ
 * `received_date`, `due_date`, `notes`. Text `""` = xoá; ngày `null` = xoá.
 */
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

// ---------------------------------------------------------------- đối chiếu

/** `blocking` = chưa gửi ghi sổ được; còn lại là lệch (cần duyệt) */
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
			/** `null` = phiếu nhập giá 0 */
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
	/** Theo tiền PO */
	unit_price: Decimal;
	uom_code: string;
};

/** Một dòng hàng: PO – phiếu nhập – hoá đơn này – đã lập ở hoá đơn khác */
export type MatchLine = {
	line_id: string;
	line_no: number;
	item: ItemRef;
	/** Đơn vị nhận (đơn vị của lượng trên hoá đơn và phiếu nhập) */
	uom_code: string;
	po_line: MatchPoLine | null;
	gr_line: InvoiceGrLine;
	gr_currency: Currency;
	/** Đã lập ở hoá đơn khác (chờ duyệt / đã ghi sổ), đơn vị nhận */
	invoiced_elsewhere_qty: Decimal;
	qty: Decimal;
	unit_price: Decimal;
	/** (giá HĐ − giá phiếu nhập) / giá phiếu nhập × 100; `null` = phiếu nhập giá 0 */
	price_diff_pct: Decimal | null;
	blocked: boolean;
	has_variance: boolean;
	issues: MatchIssue[];
};

export type InvoiceMatch = {
	/** Kết quả nếu gửi ghi sổ lúc này */
	match_status: MatchStatus;
	/** Có dòng vi phạm luật cứng → chưa gửi ghi sổ được */
	blocked: boolean;
	lines: MatchLine[];
};

// ---------------------------------------------------------------- chưa lập hoá đơn

/** Dòng phiếu nhập theo PO (đã ghi sổ) còn lượng chưa lập hoá đơn */
export type UninvoicedLine = {
	gr_line_id: string;
	gr_id: string;
	gr_number: string;
	received_at: string;
	vendor: VendorRef;
	po_number: string;
	line_no: number;
	item: ItemRef;
	/** Đơn vị nhận */
	uom_code: string;
	received_qty: Decimal;
	/** Đã lập ở hoá đơn chờ duyệt / đã ghi sổ */
	invoiced_qty: Decimal;
	remaining_qty: Decimal;
	/** Đơn giá phiếu nhập (tiền của phiếu nhập) */
	unit_cost: Decimal;
	currency: Currency;
	lot_code: string | null;
};

export type UninvoicedQuery = Omit<PageQuery, "sort"> & {
	vendor_id?: string;
	gr_id?: string;
};

// ---------------------------------------------------------------- điều chỉnh giá vốn

export type CostInvoiceRef = {
	id: string;
	invoice_number: string;
	vendor: VendorRef;
	series: string | null;
	number: string;
};

/** Một lần điều chỉnh giá vốn lô do hoá đơn NCC. Giá theo 1 đơn vị chính (VND) */
export type CostAdjustment = {
	id: string;
	lot: LotSummary;
	item: ItemRef;
	invoice: CostInvoiceRef;
	/** Dòng đảo (huỷ hoá đơn): trỏ điều chỉnh gốc */
	reverses_adjustment_id: string | null;
	adjusted_at: string;
	lot_qty_base: Decimal;
	amount_vnd: Decimal;
	unit_cost_delta_vnd: Decimal;
	old_unit_cost_vnd: Decimal;
	new_unit_cost_vnd: Decimal;
	/** Phần còn tồn lúc điều chỉnh (đã ghi vào sổ kho) */
	remaining_qty_base: Decimal;
	remaining_value_vnd: Decimal;
	/** Phần đã ra khỏi lô: chỉ ghi số liệu để kế toán xử lý */
	consumed_qty_base: Decimal;
	consumed_value_vnd: Decimal;
	created_by: UserRef;
};

/** Chứng từ đã lấy hàng ra khỏi lô trước lần điều chỉnh */
export type CostConsumption = {
	document: StockDocRef;
	movement_type: MovementType;
	issue_type: IssueType | null;
	production_order: {
		id: string;
		order_number: string;
		batch_no: string;
	} | null;
	/** Dương = ra khỏi lô; âm = trả lại lô */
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
		/** `/goods-receipts` (cho `/uninvoiced`) */
		private readonly receipts: FetchAPI,
	) {}

	/** VENDOR_INVOICE_VIEW */
	list(query: VendorInvoiceListQuery) {
		return this.http.get<Page<VendorInvoice>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<VendorInvoiceDetail>(`/${id}`);
	}

	/** VENDOR_INVOICE_VIEW. Chạy được ở mọi trạng thái */
	match(id: string) {
		return this.http.get<InvoiceMatch>(`/${id}/match`);
	}

	/** VENDOR_INVOICE_VIEW. Dòng phiếu nhập theo PO còn lượng chưa lập hoá đơn */
	uninvoiced(query: UninvoicedQuery) {
		return this.receipts.get<Page<UninvoicedLine>>("/uninvoiced", {
			params: query,
		});
	}

	/** VENDOR_INVOICE_CREATE. Trùng ký hiệu + số của NCC → 409 */
	create(input: CreateVendorInvoiceInput) {
		return this.http.post<VendorInvoiceDetail>("", input);
	}

	/** VENDOR_INVOICE_UPDATE */
	update(id: string, input: UpdateVendorInvoiceInput) {
		return this.http.patch<VendorInvoiceDetail>(`/${id}`, input);
	}

	/** VENDOR_INVOICE_DELETE. Chỉ nháp */
	remove(id: string) {
		return this.http.delete<void>(`/${id}`);
	}

	/** VENDOR_INVOICE_UPDATE. Chỉ nháp */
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

	/**
	 * VENDOR_INVOICE_POST. Khớp → ghi sổ; lệch → chờ duyệt (hoặc ghi sổ luôn nếu người gửi
	 * có quyền duyệt và khác người lập). Vi phạm luật cứng → 409.
	 */
	post(id: string) {
		return this.http.post<VendorInvoiceDetail>(`/${id}/post`);
	}

	/** VENDOR_INVOICE_APPROVE. Người duyệt phải khác người lập (403) */
	approve(id: string) {
		return this.http.post<VendorInvoiceDetail>(`/${id}/approve`);
	}

	/** VENDOR_INVOICE_APPROVE. Trả về nháp */
	reject(id: string, reason: string) {
		return this.http.post<VendorInvoiceDetail>(`/${id}/reject`, { reason });
	}

	/** VENDOR_INVOICE_POST. Đã ghi sổ → huỷ (điều chỉnh giá vốn ngược) */
	cancel(id: string, reason: string) {
		return this.http.post<VendorInvoiceDetail>(`/${id}/cancel`, { reason });
	}

	/** VENDOR_INVOICE_UPDATE. PDF / JPG / PNG / WebP ≤ 20 MB; hoá đơn đã huỷ → 409 */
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

	/** VENDOR_INVOICE_UPDATE. XML hoá đơn điện tử, UTF-8, ≤ 5 MB */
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

/** `/cost-adjustments` (STOCK_VIEW, chỉ đọc) */
export class CostAdjustmentApi {
	constructor(private readonly http: FetchAPI) {}

	list(query: CostAdjustmentListQuery) {
		return this.http.get<Page<CostAdjustment>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<CostAdjustmentDetail>(`/${id}`);
	}
}
