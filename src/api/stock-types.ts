import type { DateString, Decimal, Page, UserRef } from "./types";
import type { ItemRef, ItemType, VendorRef } from "./vendor-api";
import type { BinType } from "./warehouse-api";

export type { BinType, ItemRef, ItemType, UserRef, VendorRef };

export type PartialDate = string;

export type StockDocStatus = "DRAFT" | "POSTED" | "CANCELLED";

export type LotStatus = "QUARANTINE" | "RELEASED" | "REJECTED" | "RETEST";

export type ParentRef = {
	id: string;
	code: string;
	name: string;
	is_active: boolean;
};

export type StockBin = {
	id: string;
	code: string;
	name: string;
	bin_type: BinType;
	zone: ParentRef;
	location: ParentRef;
	is_usable: boolean;
};

export type VendorLotRef = {
	id: string;
	vendor_lot_code: string;
	vendor: VendorRef | null;
	manufacturer: string | null;
	origin: string | null;
	mfg_date: PartialDate | null;
	expiry_date: PartialDate | null;
	has_coa: boolean;
};

export type FileInfo = {
	file_id: string;
	original_name: string;
	mime_type: string;
	size: number;
	uploaded_by: UserRef;
	uploaded_at: string;
};

export type DownloadUrl = {
	url: string;
	expires_at: string;
};

export type StockDocKind =
	| "OPENING"
	| "GOODS_RECEIPT"
	| "TRANSFER"
	| "ISSUE"
	| "COUNT"
	| "ADJUSTMENT"
	| "PRODUCTION_RECEIPT"
	| "PRODUCTION_RETURN"
	| "VENDOR_INVOICE"
	| "CUSTOMER_RETURN";

export type StockDocRef = {
	kind: StockDocKind;
	id: string;
	number: string;
	production_order_id?: string | null;
};

export type MovementType =
	| "OPENING"
	| "RECEIPT"
	| "TRANSFER_OUT"
	| "TRANSFER_IN"
	| "ISSUE"
	| "RETURN_OUT"
	| "SCRAP"
	| "ADJUSTMENT"
	| "PRODUCTION_IN"
	| "PRODUCTION_RETURN"
	| "COST_ADJUSTMENT"
	| "CUSTOMER_RETURN";

export type IssueType =
	| "PRODUCTION"
	| "QC_SAMPLE"
	| "SALE"
	| "RETURN_VENDOR"
	| "SCRAP";

export type AdjustmentReason =
	| "DAMAGE"
	| "LOSS"
	| "FOUND"
	| "EXPIRED"
	| "OTHER";

export type CountStatus = "DRAFT" | "COUNTING" | "POSTED" | "CANCELLED";

export type LotSummary = {
	id: string;
	lot_code: string;
	status: LotStatus;
	vendor_lot_code: string | null;
	expiry_date: PartialDate | null;
	is_expired: boolean;
	received_at: string;
};

export type Movement = {
	id: string;
	movement_type: MovementType;
	movement_at: string;
	item: ItemRef;
	lot: LotSummary;
	bin: StockBin;
	qty_base: Decimal;
	unit_cost_vnd: Decimal;
	value_vnd: Decimal;
	document: StockDocRef;
	reverses_movement_id: string | null;
	created_by: UserRef;
	notes: string | null;
	created_at: string;
};

export type StockTotals = {
	opening_qty: Decimal;
	opening_value: Decimal;
	in_qty: Decimal;
	in_value: Decimal;
	out_qty: Decimal;
	out_value: Decimal;
	adjust_value: Decimal;
	closing_qty: Decimal;
	closing_value: Decimal;
};

export type StockCardEntry = Movement & {
	in_qty: Decimal;
	out_qty: Decimal;
	in_value: Decimal;
	out_value: Decimal;
	adjust_value: Decimal;
	balance_qty: Decimal;
	balance_value: Decimal;
};

export type StockCard = {
	item: ItemRef;
	from: DateString;
	to: DateString;
	totals: StockTotals;
	entries: Page<StockCardEntry>;
};

export type StockDocAudit = {
	created_at: string;
	updated_at: string;
	posted_by: UserRef | null;
	posted_at: string | null;
	cancelled_by: UserRef | null;
	cancelled_at: string | null;
	cancel_reason: string | null;
};

export type StockDocHeader = StockDocAudit & {
	id: string;
	status: StockDocStatus;
	reason: string | null;
	notes: string | null;
	line_count: number;
	created_by: UserRef;
};

export type NewVendorLotInput = {
	vendor_lot_code: string;
	coa_name?: string | null;
	manufacturer?: string | null;
	origin?: string | null;
	mfg_date?: PartialDate | null;
	expiry_date?: PartialDate | null;
};

export type { DateString, Decimal };
