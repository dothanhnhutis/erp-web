import { getExcel } from "#/lib/excel-export";
import type { FetchAPI } from "./api";
import type { LotBalance } from "./lot-api";
import type { IssueLineInput } from "./stock-issue-api";
import type {
	BinType,
	DateString,
	IssueType,
	ItemRef,
	ItemType,
	LotStatus,
	LotSummary,
	Movement,
	MovementType,
	StockBin,
	StockCard,
	StockTotals,
} from "./stock-types";
import type { Decimal, Page } from "./types";

export type Balance = {
	item: ItemRef;
	lot: LotSummary;
	bin: StockBin;
	qty_base: Decimal;
	reserved_qty_base: Decimal;
	available_qty_base: Decimal;
	unit_cost_vnd: Decimal;
	value_vnd: Decimal;
	updated_at: string;
};

export type BalanceListQuery = {
	page?: number;
	page_size?: number;
	q?: string;
	sort?: string;
	item_id?: string;
	lot_id?: string;
	location_id?: string;
	zone_id?: string;
	storage_bin_id?: string;
	item_type?: ItemType;
	lot_status?: LotStatus;
	bin_type?: BinType;
	expires_before?: DateString;
	include_zero?: boolean;
};

export type MovementListQuery = {
	page?: number;
	page_size?: number;
	item_id?: string;
	lot_id?: string;
	storage_bin_id?: string;
	location_id?: string;
	movement_type?: MovementType;
	from?: DateString;
	to?: DateString;
};

export type StockCardQuery = {
	from: DateString;
	to: DateString;
	lot_id?: string;
	storage_bin_id?: string;
	location_id?: string;
	page?: number;
	page_size?: number;
};

export type StockSummaryQuery = {
	from: DateString;
	to: DateString;
	location_id?: string;
	item_type?: ItemType;
	q?: string;
	page?: number;
	page_size?: number;
};

export type StockSummaryRow = StockTotals & { item: ItemRef };

export type ExpiringAlertQuery = {
	page?: number;
	page_size?: number;
	within_days?: number;
	location_id?: string;
	item_type?: ItemType;
	item_id?: string;
	status?: LotStatus;
	expired?: boolean;
};

export type RetestAlertQuery = {
	page?: number;
	page_size?: number;
	within_days?: number;
	location_id?: string;
	item_type?: ItemType;
	item_id?: string;
};

export type LowStockAlertQuery = {
	page?: number;
	page_size?: number;
	location_id?: string;
	item_type?: ItemType;
};

export type ExpiringLot = {
	item: ItemRef;
	lot: LotSummary;
	days_left: number;
	warning_days: number;
	qty_base: Decimal;
	value_vnd: Decimal;
	balances: LotBalance[];
};

export type RetestDueLot = {
	item: ItemRef;
	lot: LotSummary;
	retest_date: DateString;
	days_left: number;
	qty_base: Decimal;
	value_vnd: Decimal;
	balances: LotBalance[];
};

export type LowStockItem = {
	item: ItemRef;
	min_stock_qty_base: Decimal;
	reorder_qty_base: Decimal | null;
	released_qty_base: Decimal;
	quarantine_qty_base: Decimal;
	on_order_qty_base: Decimal;
	available_qty_base: Decimal;
	shortage_qty_base: Decimal;
	suggested_order_qty_base: Decimal;
};

export type AlertSummary = {
	expired: number;
	expiring: number;
	retest_due: number;
	low_stock: number;
	expiry_warning_days: number;
	retest_warning_days: number;
};

export type PickSuggestionInput = {
	issue_type: IssueType;
	production_order_id?: string;
	issued_at?: string;
	lines: IssueLineInput[];
};

export type PickedLot = {
	lot: LotSummary;
	bin: StockBin;
	uom_id: string;
	uom_code: string;
	qty: Decimal;
	qty_base: Decimal;
	available_qty_base: Decimal;
};

export type PickSuggestion = {
	line: number;
	sales_order_line_id?: string | null;
	item?: ItemRef;
	requested_qty_base: Decimal | null;
	picks: PickedLot[];
	short_qty_base: Decimal | null;
	error?: string;
};

export class StockApi {
	constructor(private readonly http: FetchAPI) {}

	balances(query: BalanceListQuery) {
		return this.http.get<Page<Balance>>("/balances", { params: query });
	}

	exportBalances(query: BalanceListQuery) {
		return getExcel(this.http, "/balances/export", query);
	}

	movements(query: MovementListQuery) {
		return this.http.get<Page<Movement>>("/movements", { params: query });
	}

	exportMovements(query: MovementListQuery) {
		return getExcel(this.http, "/movements/export", query);
	}

	itemCard(itemId: string, query: StockCardQuery) {
		return this.http.get<StockCard>(`/items/${itemId}/card`, {
			params: query,
		});
	}

	exportItemCard(itemId: string, query: StockCardQuery) {
		return getExcel(this.http, `/items/${itemId}/card/export`, query);
	}

	summary(query: StockSummaryQuery) {
		return this.http.get<Page<StockSummaryRow>>("/summary", { params: query });
	}

	exportSummary(query: StockSummaryQuery) {
		return getExcel(this.http, "/summary/export", query);
	}

	expiringAlerts(query: ExpiringAlertQuery) {
		return this.http.get<Page<ExpiringLot>>("/alerts/expiring", {
			params: query,
		});
	}

	retestAlerts(query: RetestAlertQuery) {
		return this.http.get<Page<RetestDueLot>>("/alerts/retest-due", {
			params: query,
		});
	}

	lowStockAlerts(query: LowStockAlertQuery) {
		return this.http.get<Page<LowStockItem>>("/alerts/low-stock", {
			params: query,
		});
	}

	alertSummary() {
		return this.http.get<AlertSummary>("/alerts/summary");
	}

	pickSuggestions(input: PickSuggestionInput) {
		return this.http.post<PickSuggestion[]>("/pick-suggestions", input);
	}
}
