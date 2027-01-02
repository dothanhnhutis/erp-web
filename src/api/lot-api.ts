import type { FetchAPI } from "./api";
import type { CustomerRef } from "./customer-api";
import type { ProductionOrder } from "./production-order-api";
import type { SalesOrderRef } from "./sales-order-api";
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

export type ReleaseBasis = "QC" | "WAREHOUSE";

export type LotTestStatus = "PENDING" | "PASS" | "FAIL";

export type LotPending =
	| "MISSING_COA"
	| "UNTESTED"
	| "EXPIRED_IN_USE"
	| "SALE_BLOCKED"
	| "WAREHOUSE_ACCEPTED";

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
	qc_notes: string | null;
	retest_date: DateString | null;
	mfg_date: DateString | null;
	expiry_date: PartialDate | null;
	is_expired: boolean;
	expiry_extended: boolean;
	qty_base: Decimal;
	source: StockDocRef | null;
	production_order_id: string | null;
	market_lot_code: string | null;
	release_basis: ReleaseBasis | null;
	missing_coa: boolean;
	test_status: LotTestStatus | null;
	open_expired_input: boolean;
	sale_blocked: boolean;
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
	from_status: LotStatus | null;
	to_status: LotStatus;
	notes: string | null;
	created_by: UserRef;
	created_at: string;
};

export type LotDetail = Lot & {
	balances: LotBalance[];
	qc_events: LotStatusEvent[];
	reevaluations: LotReevaluation[];
	tests: LotTest[];
};

export type ReevaluationMethod = "VENDOR_COA" | "IN_HOUSE" | "EXTERNAL_LAB";
export type ReevaluationResult = "PASS" | "FAIL";

export type LotReevaluation = {
	id: string;
	method: ReevaluationMethod;
	lab_name: string | null;
	report_no: string | null;
	tested_on: DateString;
	result: ReevaluationResult;
	old_expiry_date: DateString | null;
	new_expiry_date: DateString | null;
	new_retest_date: DateString | null;
	file: EvidenceFile;
	notes: string | null;
	created_by: UserRef;
	created_at: string;
};

export type EvidenceFile = {
	file_id: string;
	original_name: string;
	mime_type: string;
	size: number;
	uploaded_by: UserRef;
	uploaded_at: string;
};

export type LotTest = {
	id: string;
	result: ReevaluationResult;
	lab_name: string | null;
	report_no: string | null;
	tested_on: DateString;
	file: EvidenceFile;
	notes: string | null;
	created_by: UserRef;
	created_at: string;
};

export type RecordLotTestInput = {
	result: ReevaluationResult;
	lab_name?: string | null;
	report_no?: string | null;
	tested_on: DateString;
	notes?: string | null;
	file: File;
};

export type ReevaluateLotInput = {
	method: ReevaluationMethod;
	lab_name?: string | null;
	report_no?: string | null;
	tested_on: DateString;
	result: ReevaluationResult;
	new_expiry_date?: DateString | null;
	new_retest_date?: DateString | null;
	notes?: string | null;
	also_lot_ids?: string[];
	file: File;
};

export type LotListQuery = PageQuery & {
	item_id?: string;
	status?: LotStatus;
	vendor_lot_id?: string;
	has_stock?: boolean;
	location_id?: string;
	bin_type?: BinType;
	expired?: boolean;
	pending?: LotPending;
};

export type LotQcInput = {
	notes?: string | null;
	retest_date?: DateString | null;
};

export type TraceDirection = "backward" | "forward";

export type TraceProductionOrder = ProductionOrder;

export type TraceLink = {
	input_lot_id: string;
	production_order_id: string;
	output_lot_id: string | null;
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
	receipt: {
		vendor: VendorRef | null;
		seller_name: string | null;
		invoice_no: string | null;
		invoice_date: DateString | null;
		has_invoice_file: boolean;
		purchase_order: { id: string; po_number: string } | null;
	} | null;
	distributions:
		| {
				issue: StockDocRef;
				issue_type: IssueType;
				issued_at: string;
				vendor: VendorRef | null;
				customer: CustomerRef | null;
				counterparty: string | null;
				qty_base: Decimal;
		  }[]
		| null;
	balances:
		| { bin: StockBin; qty_base: Decimal; reserved_qty_base: Decimal }[]
		| null;
};

export type LotTrace = {
	direction: TraceDirection;
	lots: TraceLot[];
	production_orders: TraceProductionOrder[];
	links: TraceLink[];
	truncated: boolean;
};

export type RecallDelivery = {
	issue: StockDocRef;
	issued_at: string;
	lot_code: string;
	qty_base: Decimal;
	sales_order: SalesOrderRef | null;
};

export type RecallCustomer = {
	customer: CustomerRef | null;
	name: string | null;
	phone: string | null;
	email: string | null;
	address: string | null;
	contact_name: string | null;
	item: ItemRef;
	base_uom_code: string;
	issued_qty_base: Decimal;
	returned_qty_base: Decimal;
	outstanding_qty_base: Decimal;
	deliveries: RecallDelivery[];
};

export type Recall = {
	lots: { id: string; lot_code: string; item: ItemRef }[];
	customers: RecallCustomer[];
	truncated: boolean;
};

export type PackageStatus = "ACTIVE" | "VOID";

export type Package = {
	id: string;
	package_code: string;
	lot_id: string;
	seq_no: number;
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

export type ReplacePackagesInput =
	| { count: number }
	| { quantities: Decimal[] };

export type PackageScan = Package & { lot: LotDetail };

export type ScanResult =
	| { kind: "PACKAGE"; code: string; package: Package; lot: LotDetail }
	| { kind: "LOT"; code: string; lot: LotDetail }
	| { kind: "BIN"; code: string; bin: StockBin }
	| { kind: "ITEM"; code: string; item: ItemRef }
	| { kind: "ORDER"; code: string; order: ScannedOrder };

export type ScannedOrder = Pick<
	ProductionOrder,
	"id" | "order_number" | "batch_no" | "production_type" | "status"
>;

export type MarketLotSummary = {
	market_lot_code: string;
	item: ItemRef;
	batch_count: number;
	produced_qty_base: Decimal;
	on_hand_qty_base: Decimal;
	sold_qty_base: Decimal;
	first_mfg_date: DateString | null;
	last_mfg_date: DateString | null;
};

export type MarketLotListQuery = PageQuery & {
	item_id?: string;
	from?: DateString;
	to?: DateString;
};

export type MarketLotDetail = {
	market_lot_code: string;
	summaries: MarketLotSummary[];
	trace: LotTrace;
};

export type LabelKind = "PACKAGE" | "LOT_STATUS" | "BIN";

export type PrintLabelsInput = {
	kind: LabelKind;
	ids: string[];
	copies?: number;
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
	qty_base: Decimal;
	base_uom_code: string;
	manufacturer: string | null;
	mfg_date: PartialDate | null;
	expiry_date: PartialDate | null;
	source_number: string | null;
	received_at: string;
};

export type Label = {
	print_id: string;
	target_id: string;
	is_reprint: boolean;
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

export class LotApi {
	constructor(private readonly http: FetchAPI) {}

	list(query: LotListQuery) {
		return this.http.get<Page<Lot>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<LotDetail>(`/${id}`);
	}

	setVendorLot(id: string, vendorLotId: string | null) {
		return this.http.patch<LotDetail>(`/${id}`, {
			vendor_lot_id: vendorLotId,
		});
	}

	release(id: string, input: LotQcInput) {
		return this.http.post<LotDetail>(`/${id}/release`, input);
	}

	reject(id: string, notes: string) {
		return this.http.post<LotDetail>(`/${id}/reject`, { notes });
	}

	hold(id: string, notes: string) {
		return this.http.post<LotDetail>(`/${id}/hold`, { notes });
	}

	retest(id: string, notes: string | null) {
		return this.http.post<LotDetail>(`/${id}/retest`, { notes });
	}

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

	downloadReevaluationFile(id: string, reevaluationId: string) {
		return this.http.get<DownloadUrl>(
			`/${id}/reevaluations/${reevaluationId}/file`,
		);
	}

	recordTest(id: string, input: RecordLotTestInput) {
		const form = new FormData();
		const text = (name: string, value: string | null | undefined) => {
			if (value) form.append(name, value);
		};
		text("result", input.result);
		text("lab_name", input.lab_name);
		text("report_no", input.report_no);
		text("tested_on", input.tested_on);
		text("notes", input.notes);
		form.append("file", input.file);
		return this.http.post<LotDetail>(`/${id}/tests`, form);
	}

	downloadTestFile(id: string, testId: string) {
		return this.http.get<DownloadUrl>(`/${id}/tests/${testId}/file`);
	}

	setRetestDate(id: string, retestDate: DateString | null) {
		return this.http.put<LotDetail>(`/${id}/retest-date`, {
			retest_date: retestDate,
		});
	}

	setDates(id: string, mfgDate: DateString, expiryDate: DateString | null) {
		return this.http.put<LotDetail>(`/${id}/dates`, {
			mfg_date: mfgDate,
			expiry_date: expiryDate,
		});
	}

	setMarketLotCode(id: string, code: string | null) {
		return this.http.put<LotDetail>(`/${id}/market-lot-code`, {
			market_lot_code: code,
		});
	}

	trace(id: string, direction: TraceDirection) {
		return this.http.get<LotTrace>(`/${id}/trace`, { params: { direction } });
	}

	recall(id: string) {
		return this.http.get<Recall>(`/${id}/recall`);
	}

	movements(id: string, query: { page?: number; page_size?: number }) {
		return this.http.get<StockCard>(`/${id}/movements`, { params: query });
	}

	packages(id: string) {
		return this.http.get<Package[]>(`/${id}/packages`);
	}

	replacePackages(id: string, input: ReplacePackagesInput) {
		return this.http.put<Package[]>(`/${id}/packages`, input);
	}
}

export class MarketLotApi {
	constructor(private readonly http: FetchAPI) {}

	list(query: MarketLotListQuery) {
		return this.http.get<Page<MarketLotSummary>>("", { params: query });
	}

	get(code: string, itemId?: string) {
		return this.http.get<MarketLotDetail>(`/${encodeURIComponent(code)}`, {
			params: { item_id: itemId },
		});
	}

	recall(code: string, itemId?: string) {
		return this.http.get<Recall>(`/${encodeURIComponent(code)}/recall`, {
			params: { item_id: itemId },
		});
	}
}

export class ScanApi {
	constructor(private readonly http: FetchAPI) {}

	resolve(code: string) {
		return this.http.get<ScanResult>(`/${encodeURIComponent(code.trim())}`);
	}
}

export class PackageApi {
	constructor(
		private readonly packagesHttp: FetchAPI,
		private readonly labelsHttp: FetchAPI,
	) {}

	scan(code: string) {
		return this.packagesHttp.get<PackageScan>(
			`/${encodeURIComponent(code.trim())}`,
		);
	}

	printLabels(input: PrintLabelsInput) {
		return this.labelsHttp.post<PrintLabelsResult>("/print", input);
	}
}
