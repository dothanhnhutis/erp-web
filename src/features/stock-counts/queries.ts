import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type { StockCountListQuery } from "#/api/stock-count-api";

export const countKeys = {
	all: ["stock-counts"] as const,
	lists: () => [...countKeys.all, "list"] as const,
	list: (query: StockCountListQuery) => [...countKeys.lists(), query] as const,
	detail: (id: string) => [...countKeys.all, "detail", id] as const,
};

export const countListQueryOptions = (query: StockCountListQuery) =>
	queryOptions({
		queryKey: countKeys.list(query),
		queryFn: async () => (await globalServices.stockCount.list(query)).data,
		placeholderData: keepPreviousData,
	});

export const countDetailQueryOptions = (id: string) =>
	queryOptions({
		queryKey: countKeys.detail(id),
		queryFn: async () => (await globalServices.stockCount.get(id)).data,
	});
