import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type { StockAdjustmentListQuery } from "#/api/stock-adjustment-api";

export const adjustmentKeys = {
	all: ["stock-adjustments"] as const,
	lists: () => [...adjustmentKeys.all, "list"] as const,
	list: (query: StockAdjustmentListQuery) =>
		[...adjustmentKeys.lists(), query] as const,
	detail: (id: string) => [...adjustmentKeys.all, "detail", id] as const,
};

export const adjustmentListQueryOptions = (query: StockAdjustmentListQuery) =>
	queryOptions({
		queryKey: adjustmentKeys.list(query),
		queryFn: async () =>
			(await globalServices.stockAdjustment.list(query)).data,
		placeholderData: keepPreviousData,
	});

export const adjustmentDetailQueryOptions = (id: string) =>
	queryOptions({
		queryKey: adjustmentKeys.detail(id),
		queryFn: async () => (await globalServices.stockAdjustment.get(id)).data,
	});
