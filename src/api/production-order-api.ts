import type { RichTextDoc } from "#/components/common/rich-text/schema";
import { getFile } from "#/lib/file-export";
import type { FetchAPI } from "./api";
import type { BomStatus } from "./bom-api";
import type { StockIssueLine } from "./stock-issue-api";
import type {
	DateString,
	ItemRef,
	LotSummary,
	StockBin,
	StockDocStatus,
	UserRef,
} from "./stock-types";
import type { Decimal, Page, PageQuery } from "./types";

export type ProductionType = "COMPOUNDING" | "PACKAGING";

export type ProductionOrderStatus =
	| "DRAFT"
	| "RELEASED"
	| "IN_PROGRESS"
	| "COMPLETED"
	| "CANCELLED";

export type ReservationStatus = "ACTIVE" | "CONSUMED" | "RELEASED";

export type ProductionOrder = {
	id: string;
	order_number: string;
	production_type: ProductionType;
	item: ItemRef;
	bom_id: string;
	bom_version: number;
	bom_status: BomStatus;
	batch_no: string;
	market_lot_code: string | null;
	planned_qty: Decimal;
	uom_id: string;
	uom_code: string;
	uom_name: string;
	conversion_factor: Decimal;
	planned_qty_base: Decimal;
	planned_start: DateString;
	planned_end: DateString;
	status: ProductionOrderStatus;
	notes: string | null;
	produced_qty_base: Decimal | null;
	used_expired_lots: string[];
	created_by: UserRef;
	released_by: UserRef | null;
	released_at: string | null;
	completed_by: UserRef | null;
	completed_at: string | null;
	cancelled_by: UserRef | null;
	cancelled_at: string | null;
	cancel_reason: string | null;
	created_at: string;
	updated_at: string;
};

export type OrderPhase = {
	id: string;
	seq: number;
	code: string;
};

export type MaterialSubstitute = {
	issue_line_id: string;
	issue_id: string;
	issue_number: string;
	item: ItemRef;
	is_lot_managed: boolean;
	lot_id: string;
	lot_code: string;
	qty_base: Decimal;
	for_qty_base: Decimal;
	reason: string;
	allowed_by: UserRef | null;
	allowed_at: string | null;
};

export type OrderMaterial = {
	id: string;
	line_no: number;
	phase_code: string | null;
	item: ItemRef;
	is_stock_tracked: boolean;
	is_lot_managed: boolean;
	standard_qty_base: Decimal;
	scrap_rate: Decimal;
	required_qty_base: Decimal;
	issued_qty_base: Decimal;
	returned_qty_base: Decimal;
	net_issued_qty_base: Decimal;
	remaining_qty_base: Decimal;
	used_qty_base: Decimal | null;
	damaged_qty_base: Decimal | null;
	variance_notes: string | null;
	substitutes: MaterialSubstitute[];
};

export type Reservation = {
	id: string;
	item: ItemRef;
	lot: LotSummary;
	bin: StockBin;
	qty_base: Decimal;
	weighed_qty_base: Decimal;
	status: ReservationStatus;
	created_by: UserRef;
	created_at: string;
	updated_at: string;
};

export type OrderIssue = {
	id: string;
	issue_number: string;
	status: StockDocStatus;
	issued_at: string;
	line_count: number;
};

export type ProductionReturnLine = {
	id: string;
	line_no: number;
	material_id: string;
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
};

export type ProductionReturn = {
	id: string;
	return_number: string;
	returned_at: string;
	status: StockDocStatus;
	notes: string | null;
	created_by: UserRef;
	cancelled_by: UserRef | null;
	cancelled_at: string | null;
	cancel_reason: string | null;
	created_at: string;
	lines: ProductionReturnLine[];
};

export type ProductionReceipt = {
	id: string;
	receipt_number: string;
	lot: LotSummary;
	mfg_date: DateString | null;
	bin: StockBin;
	uom_id: string;
	uom_code: string;
	uom_name: string;
	conversion_factor: Decimal;
	qty: Decimal;
	qty_base: Decimal;
	unit_cost_vnd: Decimal;
	received_at: string;
	notes: string | null;
	created_by: UserRef;
	created_at: string;
};

export type ProductionOrderDetail = ProductionOrder & {
	phases: OrderPhase[];
	process_doc: RichTextDoc | null;
	materials: OrderMaterial[];
	reservations: Reservation[];
	issues: OrderIssue[];
	returns: ProductionReturn[];
	receipt: ProductionReceipt | null;
	losses: OrderLoss[];
};

export type OrderLoss = {
	id: string;
	issue_line_id: string;
	item: ItemRef;
	lot_id: string;
	lot_code: string;
	qty_base: Decimal;
	created_by: UserRef;
	created_at: string;
};

export type WeighingMaterial = {
	id: string;
	line_no: number;
	phase_code: string | null;
	item: ItemRef;
	is_stock_tracked: boolean;
	required_qty_base: Decimal;
	taken_qty_base: Decimal;
	weighed_qty_base: Decimal;
};

export type WeighingLine = StockIssueLine & {
	issue_id: string;
	issue_number: string;
	issue_status: StockDocStatus;
	left_qty: Decimal;
	left_qty_base: Decimal;
};

export type Weighing = {
	order: ProductionOrder;
	open_slip: { id: string; issue_number: string } | null;
	materials: WeighingMaterial[];
	lines: WeighingLine[];
};

export type WeighInput = {
	lot_id: string;
	storage_bin_id: string;
	uom_id?: string;
	qty: Decimal;
	material_id?: string;
};

export type WeighOutcome = {
	weighing: Weighing;
	line_id: string;
	dropped_lines: number;
};

export type AbortOrderInput = {
	reason: string;
	lines: {
		issue_line_id: string;
		return_qty: Decimal;
		storage_bin_id?: string;
	}[];
};

export type MaterialShortage = {
	item: ItemRef;
	is_lot_managed: boolean;
	required_qty_base: Decimal;
	issued_qty_base: Decimal;
	reserved_qty_base: Decimal;
	available_qty_base: Decimal;
	short_qty_base: Decimal;
};

export type ReserveResult = ProductionOrderDetail & {
	shortages: MaterialShortage[];
};

export type ProductionOrderListQuery = PageQuery & {
	status?: ProductionOrderStatus;
	production_type?: ProductionType;
	item_id?: string;
	bom_id?: string;
	material_item_id?: string;
	planned_from?: DateString;
	planned_to?: DateString;
};

export type CreateProductionOrderInput = {
	bom_id?: string;
	item_id?: string;
	batch_no?: string;
	market_lot_code?: string | null;
	planned_qty: Decimal;
	uom_id?: string;
	planned_start: DateString;
	planned_end: DateString;
	notes?: string | null;
};

export type UpdateProductionOrderInput = {
	bom_id?: string;
	batch_no?: string;
	market_lot_code?: string;
	planned_qty?: Decimal;
	uom_id?: string;
	planned_start?: DateString;
	planned_end?: DateString;
	notes?: string;
};

export type ReservationInput = {
	lot_id: string;
	storage_bin_id: string;
	qty_base: Decimal;
};

export type ReturnLineInput = {
	material_id?: string;
	lot_id: string;
	storage_bin_id: string;
	uom_id?: string;
	qty: Decimal;
	notes?: string | null;
};

export type CreateReturnInput = {
	returned_at?: string;
	notes?: string | null;
	lines: ReturnLineInput[];
};

export type MaterialUsageInput = {
	material_id: string;
	used_qty_base?: Decimal;
	damaged_qty_base?: Decimal;
	notes?: string | null;
};

export type CompleteOrderInput = {
	produced_qty: Decimal;
	uom_id?: string;
	storage_bin_id: string;
	completed_at?: string;
	mfg_date?: DateString;
	expiry_date?: DateString;
	market_lot_code?: string;
	package_count?: number;
	materials: MaterialUsageInput[];
	notes?: string | null;
};

export type CompletionDefaults = {
	production_type: ProductionType;
	shelf_life_months: number | null;
	bulk_expiry_min: DateString | null;
	mfg_date: DateString;
	expiry_date: DateString | null;
	market_lot_code: string | null;
};

export type DossierOrder = {
	id: string;
	order_number: string;
	batch_no: string;
	production_type: ProductionType;
	status: ProductionOrderStatus;
	item: ItemRef;
	market_lot_code: string | null;
	used_expired_lots: string[];
};

export type DossierFile = { original_name: string; size_bytes: number };

export type DossierReevaluation = DossierFile & {
	tested_on: DateString;
	new_expiry_date: DateString | null;
};

export type DossierInvoice = {
	source: "VENDOR_INVOICE" | "GOODS_RECEIPT";
	id: string;
	number: string | null;
	invoice_date: DateString | null;
	files: DossierFile[];
};

export type DossierMissing = "COA" | "INVOICE";

export type DossierMaterial = {
	item: ItemRef;
	lot: { id: string; lot_code: string };
	vendor_lot: { id: string; vendor_lot_code: string } | null;
	vendor_name: string | null;
	qty_base: Decimal;
	base_uom_code: string;
	receipt: { id: string; gr_number: string } | null;
	produced_by_order_id: string | null;
	coa: DossierFile | null;
	reevaluations: DossierReevaluation[];
	invoices: DossierInvoice[];
	missing: DossierMissing[];
};

export type DossierBatch = {
	order: DossierOrder;
	materials: DossierMaterial[];
};

export type ProductionDossier = {
	order: DossierOrder;
	batches: DossierBatch[];
	file_count: number;
	total_bytes: number;
	missing_count: number;
};

const DOSSIER_TIMEOUT_MS = 15 * 60_000;

export class ProductionOrderApi {
	constructor(private readonly http: FetchAPI) {}

	list(query: ProductionOrderListQuery) {
		return this.http.get<Page<ProductionOrder>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<ProductionOrderDetail>(`/${id}`);
	}

	materials(id: string) {
		return this.http.get<MaterialShortage[]>(`/${id}/materials`);
	}

	dossier(id: string) {
		return this.http.get<ProductionDossier>(`/${id}/dossier`);
	}

	downloadDossier(id: string) {
		return getFile(
			this.http,
			`/${id}/dossier/download`,
			undefined,
			DOSSIER_TIMEOUT_MS,
		);
	}

	create(input: CreateProductionOrderInput) {
		return this.http.post<ProductionOrderDetail>("", input);
	}

	update(id: string, input: UpdateProductionOrderInput) {
		return this.http.patch<ProductionOrderDetail>(`/${id}`, input);
	}

	remove(id: string) {
		return this.http.delete<void>(`/${id}`);
	}

	release(id: string, reservations: ReservationInput[] = []) {
		return this.http.post<ReserveResult>(`/${id}/release`, { reservations });
	}

	reserve(id: string, reservations: ReservationInput[] = []) {
		return this.http.post<ReserveResult>(`/${id}/reservations`, {
			reservations,
		});
	}

	unreserve(id: string, reservationId: string) {
		return this.http.delete<ProductionOrderDetail>(
			`/${id}/reservations/${reservationId}`,
		);
	}

	createReturn(id: string, input: CreateReturnInput) {
		return this.http.post<ProductionOrderDetail>(`/${id}/returns`, input);
	}

	cancelReturn(id: string, returnId: string, reason: string) {
		return this.http.post<ProductionOrderDetail>(
			`/${id}/returns/${returnId}/cancel`,
			{ reason },
		);
	}

	completionDefaults(id: string, mfgDate?: DateString) {
		return this.http.get<CompletionDefaults>(`/${id}/completion-defaults`, {
			params: { mfg_date: mfgDate },
		});
	}

	complete(id: string, input: CompleteOrderInput) {
		return this.http.post<ProductionOrderDetail>(`/${id}/complete`, input);
	}

	weighing(id: string) {
		return this.http.get<Weighing>(`/${id}/weighing`);
	}

	weigh(id: string, input: WeighInput) {
		return this.http.post<WeighOutcome>(`/${id}/weighing/lines`, input);
	}

	undoWeighing(id: string, lineId: string) {
		return this.http.delete<Weighing>(`/${id}/weighing/lines/${lineId}`);
	}

	closeWeighing(id: string) {
		return this.http.post<Weighing>(`/${id}/weighing/close`);
	}

	abort(id: string, input: AbortOrderInput) {
		return this.http.post<ProductionOrderDetail>(`/${id}/abort`, input);
	}

	cancel(id: string, reason: string) {
		return this.http.post<ProductionOrderDetail>(`/${id}/cancel`, {
			reason,
		});
	}
}
