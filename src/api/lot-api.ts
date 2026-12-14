import type { FetchAPI } from "./api";
import type { ProductionOrder } from "./production-order-api";
import type {
	BinType,
	DateString,
	Decimal,
	DownloadUrl,
	IssueType,
	ItemRef,
	LotStatus,
	PartialDate,
	StockBin,
	StockCard,
	StockDocRef,
	UserRef,
	VendorLotRef,
	VendorRef,
} from "./stock-types";
import type { Page, PageQuery } from "./types";

// ----------------------------------------------------------------------------
// Lô
// ----------------------------------------------------------------------------

export type Lot = {
	id: string;
	lot_code: string;
	item: ItemRef;
	vendor_lot: VendorLotRef | null;
	status: LotStatus;
	unit_cost_vnd: Decimal;
	received_at: string;
	released_at: string | null;
	released_by: UserRef | null;
	rejected_at: string | null;
	rejected_by: UserRef | null;
	/** Ghi chú của lần QC gần nhất */
	qc_notes: string | null;
	retest_date: DateString | null;
	/** NSX của lô tự sản xuất (lô mua: xem lô NCC) */
	mfg_date: DateString | null;
	/** Hạn dùng của lô, không có thì lấy theo lô NCC */
	expiry_date: PartialDate | null;
	is_expired: boolean;
	/** HSD đã được gia hạn qua đánh giá lại (`expiry_date` là HSD mới; HSD gốc: lô NCC) */
	expiry_extended: boolean;
	/** Tổng tồn mọi vị trí (đơn vị cơ sở `item.base_uom_code`) */
	qty_base: Decimal;
	/** Chứng từ tạo ra lô: GOODS_RECEIPT / PRODUCTION_RECEIPT / OPENING */
	source: StockDocRef | null;
	/** Lệnh sản xuất ra lô (lô tự sản xuất) */
	production_order_id: string | null;
	/** Số lô thị trường (lô tự sản xuất; nhiều mẻ dùng chung) */
	market_lot_code: string | null;
	created_at: string;
	updated_at: string;
};

export type LotBalance = {
	bin: StockBin;
	qty_base: Decimal;
	value_vnd: Decimal;
	updated_at: string;
};

export type LotStatusEvent = {
	id: string;
	/** `null` = lúc tạo lô */
	from_status: LotStatus | null;
	to_status: LotStatus;
	notes: string | null;
	created_by: UserRef;
	created_at: string;
};

export type LotDetail = Lot & {
	balances: LotBalance[];
	/** Cũ nhất trước */
	qc_events: LotStatusEvent[];
	/** Các lần đánh giá lại, cũ nhất trước */
	reevaluations: LotReevaluation[];
};

/** COA / thư gia hạn của NCC (chỉ lô mua về) · tự kiểm nghiệm · gửi kiểm nghiệm bên ngoài */
export type ReevaluationMethod = "VENDOR_COA" | "IN_HOUSE" | "EXTERNAL_LAB";
export type ReevaluationResult = "PASS" | "FAIL";

export type LotReevaluation = {
	id: string;
	method: ReevaluationMethod;
	lab_name: string | null;
	report_no: string | null;
	tested_on: DateString;
	result: ReevaluationResult;
	/** HSD hiệu lực trước khi đánh giá lại (hạn dạng tháng: ngày 01) */
	old_expiry_date: DateString | null;
	/** `null` = giữ HSD cũ (hoặc không đạt) */
	new_expiry_date: DateString | null;
	new_retest_date: DateString | null;
	file: {
		file_id: string;
		original_name: string;
		mime_type: string;
		size: number;
		uploaded_by: UserRef;
		uploaded_at: string;
	};
	notes: string | null;
	created_by: UserRef;
	created_at: string;
};

/**
 * Đạt: duyệt lại; `new_expiry_date` bắt buộc khi lô đã hết hạn (sau hôm nay, sau HSD hiện
 * tại). Không đạt: loại lô, bắt buộc `notes`, không gửi ngày mới.
 */
export type ReevaluateLotInput = {
	method: ReevaluationMethod;
	lab_name?: string | null;
	report_no?: string | null;
	tested_on: DateString;
	result: ReevaluationResult;
	new_expiry_date?: DateString | null;
	new_retest_date?: DateString | null;
	notes?: string | null;
	/** Lô nội bộ khác cùng lô NCC áp chung kết quả */
	also_lot_ids?: string[];
	/** Bằng chứng: PDF / JPG / PNG / WebP ≤ 20 MB */
	file: File;
};

/** Sort: `lot_code` | `item_code` | `received_at` | `expiry_date` | `qty_base` (mặc định `received_at:desc`) */
export type LotListQuery = PageQuery & {
	item_id?: string;
	status?: LotStatus;
	vendor_lot_id?: string;
	has_stock?: boolean;
	/** Lô còn hàng ở vị trí loại này (`RELEASED` + `TEMPORARY` = chờ cất hàng) */
	bin_type?: BinType;
	expired?: boolean;
};

/** release: ghi chú tuỳ chọn + ngày kiểm lại; reject / hold: bắt buộc ghi lý do */
export type LotQcInput = {
	notes?: string | null;
	/** Chỉ khi duyệt; phải sau hôm nay. Bỏ trống = xoá ngày kiểm lại */
	retest_date?: DateString | null;
};

// ----------------------------------------------------------------------------
// Truy xuất nguồn gốc
// ----------------------------------------------------------------------------

export type TraceDirection = "backward" | "forward";

/** Lệnh SX trong cây truy xuất: BE trả nguyên bản ghi lệnh (như danh sách lệnh) */
export type TraceProductionOrder = ProductionOrder;

export type TraceLink = {
	input_lot_id: string;
	production_order_id: string;
	/** `null` = lệnh chưa hoàn thành */
	output_lot_id: string | null;
	/** Lượng đã dùng (xuất − trả), đơn vị cơ sở của lô vào */
	qty_base: Decimal;
};

export type TraceLot = {
	id: string;
	lot_code: string;
	depth: number;
	item: ItemRef;
	vendor_lot: VendorLotRef | null;
	status: LotStatus;
	mfg_date: DateString | null;
	expiry_date: PartialDate | null;
	is_expired: boolean;
	received_at: string;
	qty_base: Decimal;
	source: StockDocRef | null;
	production_order_id: string | null;
	market_lot_code: string | null;
	/** Chỉ khi truy ngược (lô mua vào) */
	receipt: {
		vendor: VendorRef | null;
		seller_name: string | null;
		invoice_no: string | null;
		invoice_date: DateString | null;
		has_invoice_file: boolean;
		purchase_order: { id: string; po_number: string } | null;
	} | null;
	/** Truy xuôi, hoặc các mẻ của số lô thị trường: đã xuất cho ai (không tính xuất sản xuất) */
	distributions:
		| {
				issue: StockDocRef;
				issue_type: IssueType;
				issued_at: string;
				vendor: VendorRef | null;
				counterparty: string | null;
				qty_base: Decimal;
		  }[]
		| null;
	/** Truy xuôi, hoặc các mẻ của số lô thị trường: còn tồn ở đâu */
	balances:
		| { bin: StockBin; qty_base: Decimal; reserved_qty_base: Decimal }[]
		| null;
};

export type LotTrace = {
	direction: TraceDirection;
	/** Lô gốc trước (depth 0) */
	lots: TraceLot[];
	production_orders: TraceProductionOrder[];
	links: TraceLink[];
	/** Quá 10 cấp hoặc 1000 lô → bị cắt bớt */
	truncated: boolean;
};

// ----------------------------------------------------------------------------
// Thùng
// ----------------------------------------------------------------------------

export type PackageStatus = "ACTIVE" | "VOID";

export type Package = {
	id: string;
	/** `${lot_code}-${seq:03}`, vd `LOT2611-0001-003` */
	package_code: string;
	lot_id: string;
	seq_no: number;
	/** Lượng danh nghĩa (đơn vị cơ sở) */
	qty_base: Decimal;
	status: PackageStatus;
	print_count: number;
	last_printed_at: string | null;
	created_by: UserRef;
	voided_at: string | null;
	void_reason: string | null;
	created_at: string;
	updated_at: string;
};

/** Gửi đúng một trong hai: chia đều theo số thùng, hoặc lượng từng thùng (tổng = lượng nhận) */
export type ReplacePackagesInput =
	| { count: number }
	| { quantities: Decimal[] };

/** Kết quả quét mã thùng */
export type PackageScan = Package & { lot: LotDetail };

/** Kết quả quét mã bất kỳ trên nhãn (`code` = mã đã chuẩn hoá) */
export type ScanResult =
	| { kind: "PACKAGE"; code: string; package: Package; lot: LotDetail }
	| { kind: "LOT"; code: string; lot: LotDetail }
	| { kind: "BIN"; code: string; bin: StockBin }
	| { kind: "ITEM"; code: string; item: ItemRef };

// ----------------------------------------------------------------------------
// Số lô thị trường
// ----------------------------------------------------------------------------

/** Một số lô thị trường của một mặt hàng (gom các mẻ dùng chung số) */
export type MarketLotSummary = {
	market_lot_code: string;
	item: ItemRef;
	/** Số mẻ (lô nội bộ) */
	batch_count: number;
	produced_qty_base: Decimal;
	on_hand_qty_base: Decimal;
	sold_qty_base: Decimal;
	first_mfg_date: DateString | null;
	last_mfg_date: DateString | null;
};

/** `from` / `to`: ngày sản xuất */
export type MarketLotListQuery = PageQuery & {
	item_id?: string;
	from?: DateString;
	to?: DateString;
};

/**
 * `trace` = truy ngược từ mọi mẻ: lô depth 0 = các mẻ (kèm `distributions` + `balances`),
 * sâu hơn = bán thành phẩm / nguyên liệu.
 */
export type MarketLotDetail = {
	market_lot_code: string;
	summaries: MarketLotSummary[];
	trace: LotTrace;
};

// ----------------------------------------------------------------------------
// Nhãn
// ----------------------------------------------------------------------------

export type LabelKind = "PACKAGE" | "LOT_STATUS" | "BIN";

export type PrintLabelsInput = {
	kind: LabelKind;
	/** id thùng / lô / vị trí; 1..200, không trùng */
	ids: string[];
	/** Số bản mỗi nhãn 1..100 (mặc định 1) */
	copies?: number;
	/** Bắt buộc khi có nhãn đã in trước đó */
	reason?: string;
};

export type PackageLabel = {
	package_code: string;
	package_index: number;
	package_total: number;
	qty_base: Decimal;
	base_uom_code: string;
	item_code: string;
	item_name: string;
	lot_code: string;
	lot_status: LotStatus;
	vendor_lot_code: string | null;
	market_lot_code: string | null;
	manufacturer: string | null;
	mfg_date: PartialDate | null;
	expiry_date: PartialDate | null;
	source_number: string | null;
	received_at: string;
};

export type LotStatusLabel = {
	lot_code: string;
	item_code: string;
	item_name: string;
	status: LotStatus;
	status_at: string | null;
	status_by: UserRef | null;
	vendor_lot_code: string | null;
	market_lot_code: string | null;
	expiry_date: PartialDate | null;
};

export type Label = {
	print_id: string;
	target_id: string;
	is_reprint: boolean;
	/** Chuỗi mã hoá vào QR / Code128 */
	barcode: string;
	package?: PackageLabel;
	lot_status?: LotStatusLabel;
	bin?: StockBin;
};

export type PrintLabelsResult = {
	kind: LabelKind;
	copies: number;
	labels: Label[];
};

// ----------------------------------------------------------------------------
// API
// ----------------------------------------------------------------------------

export class LotApi {
	constructor(private readonly http: FetchAPI) {}

	/** STOCK_VIEW */
	list(query: LotListQuery) {
		return this.http.get<Page<Lot>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<LotDetail>(`/${id}`);
	}

	/** LOT_UPDATE. Gắn / gỡ (`null`) lô NCC; lô đã qua QC chỉ gắn lần đầu được (409) */
	setVendorLot(id: string, vendorLotId: string | null) {
		return this.http.patch<LotDetail>(`/${id}`, {
			vendor_lot_id: vendorLotId,
		});
	}

	/** LOT_QC. Chờ QC → đã duyệt */
	release(id: string, input: LotQcInput) {
		return this.http.post<LotDetail>(`/${id}/release`, input);
	}

	/** LOT_QC. Chờ QC / đã duyệt → không đạt (bắt buộc lý do) */
	reject(id: string, notes: string) {
		return this.http.post<LotDetail>(`/${id}/reject`, { notes });
	}

	/** LOT_QC. Đã duyệt / không đạt → chờ QC (bắt buộc lý do) */
	hold(id: string, notes: string) {
		return this.http.post<LotDetail>(`/${id}/hold`, { notes });
	}

	/** LOT_QC. Đã duyệt → chờ kiểm nghiệm lại (ghi chú tuỳ chọn) */
	retest(id: string, notes: string | null) {
		return this.http.post<LotDetail>(`/${id}/retest`, { notes });
	}

	/** LOT_QC. Chốt đánh giá lại (lô chờ kiểm nghiệm lại / chờ QC đã hết hạn) kèm file */
	reevaluate(id: string, input: ReevaluateLotInput) {
		const form = new FormData();
		const text = (name: string, value: string | null | undefined) => {
			if (value) form.append(name, value);
		};
		text("method", input.method);
		text("lab_name", input.lab_name);
		text("report_no", input.report_no);
		text("tested_on", input.tested_on);
		text("result", input.result);
		text("new_expiry_date", input.new_expiry_date);
		text("new_retest_date", input.new_retest_date);
		text("notes", input.notes);
		text("also_lot_ids", input.also_lot_ids?.join(","));
		form.append("file", input.file);
		return this.http.post<LotDetail>(`/${id}/reevaluations`, form);
	}

	/** STOCK_VIEW. Link ký sẵn sống 5 phút */
	downloadReevaluationFile(id: string, reevaluationId: string) {
		return this.http.get<DownloadUrl>(
			`/${id}/reevaluations/${reevaluationId}/file`,
		);
	}

	/** LOT_QC. Chỉ lô đã duyệt; `null` = bỏ ngày kiểm lại */
	setRetestDate(id: string, retestDate: DateString | null) {
		return this.http.put<LotDetail>(`/${id}/retest-date`, {
			retest_date: retestDate,
		});
	}

	/** LOT_QC. Chỉ lô tự sản xuất; chiết rót: HSD không quá HSD bán thành phẩm */
	setDates(id: string, mfgDate: DateString, expiryDate: DateString | null) {
		return this.http.put<LotDetail>(`/${id}/dates`, {
			mfg_date: mfgDate,
			expiry_date: expiryDate,
		});
	}

	/** LOT_UPDATE. Chỉ lô tự sản xuất chưa xuất bán; `null` = bỏ */
	setMarketLotCode(id: string, code: string | null) {
		return this.http.put<LotDetail>(`/${id}/market-lot-code`, {
			market_lot_code: code,
		});
	}

	trace(id: string, direction: TraceDirection) {
		return this.http.get<LotTrace>(`/${id}/trace`, { params: { direction } });
	}

	movements(id: string, query: { page?: number; page_size?: number }) {
		return this.http.get<StockCard>(`/${id}/movements`, { params: query });
	}

	packages(id: string) {
		return this.http.get<Package[]>(`/${id}/packages`);
	}

	/** LOT_UPDATE. Đã in nhãn thùng → 409 */
	replacePackages(id: string, input: ReplacePackagesInput) {
		return this.http.put<Package[]>(`/${id}/packages`, input);
	}
}

export class MarketLotApi {
	constructor(private readonly http: FetchAPI) {}

	/** STOCK_VIEW */
	list(query: MarketLotListQuery) {
		return this.http.get<Page<MarketLotSummary>>("", { params: query });
	}

	/** STOCK_VIEW. Không có lô nào → 404 */
	get(code: string, itemId?: string) {
		return this.http.get<MarketLotDetail>(`/${encodeURIComponent(code)}`, {
			params: { item_id: itemId },
		});
	}
}

export class ScanApi {
	constructor(private readonly http: FetchAPI) {}

	/** STOCK_VIEW. Thùng → lô → vị trí `kho/khu/vị trí` → mã hàng; không khớp → 404 */
	resolve(code: string) {
		return this.http.get<ScanResult>(`/${encodeURIComponent(code.trim())}`);
	}
}

export class PackageApi {
	constructor(
		private readonly packagesHttp: FetchAPI,
		private readonly labelsHttp: FetchAPI,
	) {}

	/** STOCK_VIEW. Mã không có → 404 */
	scan(code: string) {
		return this.packagesHttp.get<PackageScan>(
			`/${encodeURIComponent(code.trim())}`,
		);
	}

	/** LABEL_PRINT. In lại mà thiếu lý do → 422 */
	printLabels(input: PrintLabelsInput) {
		return this.labelsHttp.post<PrintLabelsResult>("/print", input);
	}
}
