import { getFile } from "#/lib/file-export";
import type { FetchAPI } from "./api";
import type { BomStatus } from "./bom-api";
import type { PriceUnit } from "./item-price-api";
import type {
	DateString,
	Decimal,
	ItemRef,
	UserRef,
	VendorRef,
} from "./stock-types";
import type { Page, PageQuery } from "./types";

export type PlanStatus = "DRAFT" | "CONFIRMED" | "CANCELLED";
export type PlanAction = "BUY" | "MAKE" | "NO_BOM";

export type ProductionPlan = {
	id: string;
	plan_number: string;
	title: string | null;
	status: PlanStatus;
	revision: number;
	include_incoming: boolean;
	include_min_stock: boolean;
	notes: string | null;
	first_date: DateString | null;
	line_count: number;
	purchase_order_count: number;
	created_by: UserRef;
	confirmed_by: UserRef | null;
	confirmed_at: string | null;
	cancelled_by: UserRef | null;
	cancelled_at: string | null;
	created_at: string;
	updated_at: string;
};

export type PlanBom = { id: string; version: number; status: BomStatus };

export type ProductionPlanLine = {
	id: string;
	line_no: number;
	item: ItemRef;
	bom: PlanBom;
	bom_effective_from: DateString;
	bom_effective_to: DateString | null;
	qty: Decimal;
	uom_id: string;
	uom_code: string;
	uom_name: string;
	conversion_factor: Decimal;
	qty_base: Decimal;
	planned_date: DateString;
	notes: string | null;
};

export type PlanPurchaseOrder = {
	id: string;
	po_number: string;
	status: string;
	vendor: VendorRef;
	line_count: number;
};

export type ProductionPlanDetail = ProductionPlan & {
	lines: ProductionPlanLine[];
	purchase_orders: PlanPurchaseOrder[];
};

export type LastPurchase = {
	vendor: VendorRef | null;
	received_at: string;
	price_base_vnd: Decimal;
	price_base_vnd_with_vat: Decimal;
	vat_rate_pct: Decimal;
};

export type PlanMaterial = {
	item: ItemRef;
	is_semi_finished: boolean;
	action: PlanAction;
	bom: PlanBom | null;
	level: number;
	unit: PriceUnit | null;
	required: Decimal;
	available: Decimal;
	quarantine: Decimal;
	incoming: Decimal;
	min_stock: Decimal;
	shortage: Decimal;
	suggested: Decimal;
	ordered: Decimal;
	remaining: Decimal;
	estimated_vnd: Decimal | null;
	estimated_vnd_with_vat: Decimal | null;
	last_purchase: LastPurchase | null;
	suggested_vendor: VendorRef | null;
	vendors: VendorRef[];
};

export type PlanRequirements = {
	live: boolean;
	computed_at: string;
	stock_date: DateString | null;
	materials: PlanMaterial[];
};

export type PlanListQuery = PageQuery & {
	status?: PlanStatus;
};

export type PlanLineInput = {
	bom_id: string;
	qty: Decimal;
	uom_id?: string | null;
	planned_date: DateString;
	notes?: string | null;
};

export type PlanInput = {
	revision?: number;
	title?: string | null;
	include_incoming: boolean;
	include_min_stock: boolean;
	notes?: string | null;
	lines: PlanLineInput[];
};

export type PlanPurchaseLineInput = {
	item_id: string;
	vendor_id: string;
	qty_base: Decimal;
};

export type DraftPurchaseOrder = {
	id: string;
	po_number: string;
	vendor: VendorRef;
	currency: string;
	line_count: number;
};

export class ProductionPlanApi {
	constructor(private readonly http: FetchAPI) {}

	list(query: PlanListQuery) {
		return this.http.get<Page<ProductionPlan>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<ProductionPlanDetail>(`/${id}`);
	}

	requirements(id: string) {
		return this.http.get<PlanRequirements>(`/${id}/requirements`);
	}

	export(id: string) {
		return getFile(this.http, `/${id}/export`);
	}

	create(input: PlanInput) {
		return this.http.post<ProductionPlanDetail>("", input);
	}

	update(id: string, input: PlanInput) {
		return this.http.put<ProductionPlanDetail>(`/${id}`, input);
	}

	remove(id: string) {
		return this.http.delete<void>(`/${id}`);
	}

	confirm(id: string, revision: number) {
		return this.http.post<ProductionPlanDetail>(`/${id}/confirm`, {
			revision,
		});
	}

	cancel(id: string) {
		return this.http.post<ProductionPlanDetail>(`/${id}/cancel`, {});
	}

	createPurchaseOrders(id: string, lines: PlanPurchaseLineInput[]) {
		return this.http.post<DraftPurchaseOrder[]>(`/${id}/purchase-orders`, {
			lines,
		});
	}
}
