import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type {
	BalanceListQuery,
	ExpiringAlertQuery,
	LowStockAlertQuery,
	MovementListQuery,
	RetestAlertQuery,
	StockCardQuery,
	StockSummaryQuery,
} from "#/api/stock-api";

/** Báo cáo kho đọc từ `/stock/*`; ghi sổ / huỷ phiếu kho làm mới cả nhánh `stock` */
export const stockKeys = {
	all: ["stock"] as const,
	balances: (query: BalanceListQuery) =>
		[...stockKeys.all, "balances", query] as const,
	movements: (query: MovementListQuery) =>
		[...stockKeys.all, "movements", query] as const,
	card: (itemId: string, query: StockCardQuery) =>
		[...stockKeys.all, "card", itemId, query] as const,
	summary: (query: StockSummaryQuery) =>
		[...stockKeys.all, "summary", query] as const,
	alerts: () => [...stockKeys.all, "alerts"] as const,
	alertSummary: () => [...stockKeys.alerts(), "summary"] as const,
	expiring: (query: ExpiringAlertQuery) =>
		[...stockKeys.alerts(), "expiring", query] as const,
	retest: (query: RetestAlertQuery) =>
		[...stockKeys.alerts(), "retest", query] as const,
	lowStock: (query: LowStockAlertQuery) =>
		[...stockKeys.alerts(), "low-stock", query] as const,
};

export const balancesQueryOptions = (query: BalanceListQuery) =>
	queryOptions({
		queryKey: stockKeys.balances(query),
		queryFn: async () => (await globalServices.stock.balances(query)).data,
		placeholderData: keepPreviousData,
	});

export const movementsQueryOptions = (query: MovementListQuery) =>
	queryOptions({
		queryKey: stockKeys.movements(query),
		queryFn: async () => (await globalServices.stock.movements(query)).data,
		placeholderData: keepPreviousData,
	});

export const itemCardQueryOptions = (itemId: string, query: StockCardQuery) =>
	queryOptions({
		queryKey: stockKeys.card(itemId, query),
		queryFn: async () =>
			(await globalServices.stock.itemCard(itemId, query)).data,
		placeholderData: keepPreviousData,
	});

export const summaryQueryOptions = (query: StockSummaryQuery) =>
	queryOptions({
		queryKey: stockKeys.summary(query),
		queryFn: async () => (await globalServices.stock.summary(query)).data,
		placeholderData: keepPreviousData,
	});

/** Huy hiệu trên menu: làm mới mỗi 5 phút */
export const alertSummaryQueryOptions = queryOptions({
	queryKey: stockKeys.alertSummary(),
	queryFn: async () => (await globalServices.stock.alertSummary()).data,
	staleTime: 60_000,
	refetchInterval: 5 * 60_000,
});

export const expiringAlertsQueryOptions = (query: ExpiringAlertQuery) =>
	queryOptions({
		queryKey: stockKeys.expiring(query),
		queryFn: async () =>
			(await globalServices.stock.expiringAlerts(query)).data,
		placeholderData: keepPreviousData,
	});

export const retestAlertsQueryOptions = (query: RetestAlertQuery) =>
	queryOptions({
		queryKey: stockKeys.retest(query),
		queryFn: async () => (await globalServices.stock.retestAlerts(query)).data,
		placeholderData: keepPreviousData,
	});

export const lowStockAlertsQueryOptions = (query: LowStockAlertQuery) =>
	queryOptions({
		queryKey: stockKeys.lowStock(query),
		queryFn: async () =>
			(await globalServices.stock.lowStockAlerts(query)).data,
		placeholderData: keepPreviousData,
	});
