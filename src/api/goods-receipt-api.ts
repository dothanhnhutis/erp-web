import type { FetchAPI } from "./api";
import type {
	DownloadUrl,
	FileInfo,
	ItemRef,
	LotStatus,
	NewVendorLotInput,
	StockBin,
	StockDocStatus,
	UserRef,
	VendorLotRef,
	VendorRef,
} from "./stock-types";
import type { Currency, DateString, Decimal, Page, PageQuery } from "./types";

export type GrSourceType = "PURCHASE_ORDER" | "DIRECT";

export type GoodsReceipt = {
	id: string;
	gr_number: string;
	source_type: GrSourceType;
	vendor: VendorRef | null;
	seller_name: string | null;
	invoice_no: string | null;
	invoice_date: DateString | null;
	invoice_file: FileInfo | null;
	delivery_note_no: string | null;
	received_at: string;
	received_by: UserRef;
	status: StockDocStatus;
	currency: Currency;
	exchange_rate: Decimal;
	extra_cost: Decimal;
	extra_cost_notes: string | null;
	notes: string | null;
	line_count: number;
	goods_amount: Decimal;
	total_amount_vnd: Decimal;
	po_numbers: string[];
	posted_by: UserRef | null;
	posted_at: string | null;
	cancelled_by: UserRef | null;
	cancelled_at: string | null;
	cancel_reason: string | null;
	created_at: string;
	updated_at: string;
};

export type GrPoLineRef = {
	id: string;
	po_id: string;
	po_number: string;
	line_no: number;
	ordered_qty: Decimal;
	ordered_qty_base: Decimal;
	received_qty_base: Decimal;
	unit_price: Decimal;
};

export type ReceiptCheckMethod = "LABEL" | "COA_PAPER" | "COA_EMAIL";

export type ReceiptCheck = {
	method: ReceiptCheckMethod | null;
	matched: boolean;
	notes: string | null;
};

export type GoodsReceiptLine = {
	id: string;
	line_no: number;
	po_line: GrPoLineRef | null;
	item: ItemRef;
	vendor_item_code: string | null;
	vendor_item_name: string | null;
	requires_qc: boolean;
	uom_id: string;
	uom_code: string;
	uom_name: string;
	conversion_factor: Decimal;
	received_qty: Decimal;
	received_qty_base: Decimal;
	invoice_qty: Decimal;
	invoice_qty_base: Decimal;
	diff_qty: Decimal;
	bin: StockBin;
	vendor_lot: VendorLotRef | null;
	unit_cost: Decimal;
	line_amount: Decimal;
	allocated_cost: Decimal;
	exchange_rate: Decimal;
	line_amount_vnd: Decimal;
	package_count: number | null;
	lot: {
		id: string;
		lot_code: string;
		status: LotStatus;
		unit_cost_vnd: Decimal;
	} | null;
	delivery_note_no: string | null;
	check: ReceiptCheck;
	notes: string | null;
	created_at: string;
	updated_at: string;
};

export type GoodsReceiptDetail = GoodsReceipt & { lines: GoodsReceiptLine[] };

export type GoodsReceiptListQuery = PageQuery & {
	status?: StockDocStatus;
	source_type?: GrSourceType;
	vendor_id?: string;
	po_id?: string;
	item_id?: string;
	date_from?: DateString;
	date_to?: DateString;
};

export type GrLineInput = {
	po_line_id?: string;
	item_id?: string;
	uom_id?: string;
	received_qty: Decimal;
	invoice_qty?: Decimal;
	storage_bin_id: string;
	vendor_lot_id?: string;
	new_vendor_lot?: NewVendorLotInput;
	unit_cost?: Decimal;
	package_count?: number;
	notes?: string | null;
	delivery_note_no?: string | null;
	check?: ReceiptCheck;
};

export type UpdateGrLineInput = {
	storage_bin_id?: string;
	uom_id?: string;
	received_qty?: Decimal;
	invoice_qty?: Decimal;
	vendor_lot_id?: string | null;
	new_vendor_lot?: NewVendorLotInput;
	unit_cost?: Decimal;
	package_count?: number | null;
	notes?: string;
	delivery_note_no?: string;
	check?: ReceiptCheck;
};

export type CreateGoodsReceiptInput = {
	source_type: GrSourceType;
	vendor_id?: string;
	seller_name?: string | null;
	po_ids?: string[];
	location_id?: string;
	receiving_bin_ids?: string[];
	currency?: Currency;
	exchange_rate?: Decimal;
	invoice_no?: string | null;
	invoice_date?: DateString;
	delivery_note_no?: string | null;
	received_at?: string;
	extra_cost?: Decimal;
	extra_cost_notes?: string | null;
	notes?: string | null;
	lines?: GrLineInput[];
};

export type UpdateGoodsReceiptInput = {
	seller_name?: string;
	invoice_no?: string;
	invoice_date?: DateString | null;
	delivery_note_no?: string;
	received_at?: string;
	currency?: Currency;
	exchange_rate?: Decimal;
	extra_cost?: Decimal;
	extra_cost_notes?: string;
	notes?: string;
};

export class GoodsReceiptApi {
	constructor(private readonly http: FetchAPI) {}

	list(query: GoodsReceiptListQuery) {
		return this.http.get<Page<GoodsReceipt>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<GoodsReceiptDetail>(`/${id}`);
	}

	create(input: CreateGoodsReceiptInput) {
		return this.http.post<GoodsReceiptDetail>("", input);
	}

	update(id: string, input: UpdateGoodsReceiptInput) {
		return this.http.patch<GoodsReceiptDetail>(`/${id}`, input);
	}

	remove(id: string) {
		return this.http.delete<void>(`/${id}`);
	}

	addLine(id: string, input: GrLineInput) {
		return this.http.post<GoodsReceiptDetail>(`/${id}/lines`, input);
	}

	updateLine(id: string, lineId: string, input: UpdateGrLineInput) {
		return this.http.patch<GoodsReceiptDetail>(`/${id}/lines/${lineId}`, input);
	}

	removeLine(id: string, lineId: string) {
		return this.http.delete<void>(`/${id}/lines/${lineId}`);
	}

	reorderLines(id: string, lineIds: string[]) {
		return this.http.put<GoodsReceiptDetail>(`/${id}/lines/order`, {
			line_ids: lineIds,
		});
	}

	post(id: string) {
		return this.http.post<GoodsReceiptDetail>(`/${id}/post`);
	}

	cancel(id: string, reason: string) {
		return this.http.post<GoodsReceiptDetail>(`/${id}/cancel`, { reason });
	}

	uploadInvoiceFile(id: string, file: File) {
		const form = new FormData();
		form.append("file", file);
		return this.http.put<GoodsReceiptDetail>(`/${id}/invoice-file`, form);
	}

	downloadInvoiceFile(id: string) {
		return this.http.get<DownloadUrl>(`/${id}/invoice-file`);
	}

	removeInvoiceFile(id: string) {
		return this.http.delete<GoodsReceiptDetail>(`/${id}/invoice-file`);
	}
}
