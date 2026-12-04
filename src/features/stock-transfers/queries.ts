import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type { StockTransferListQuery } from "#/api/stock-transfer-api";

export const transferKeys = {
	all: ["stock-transfers"] as const,
	lists: () => [...transferKeys.all, "list"] as const,
	list: (query: StockTransferListQuery) =>
		[...transferKeys.lists(), query] as const,
	detail: (id: string) => [...transferKeys.all, "detail", id] as const,
};

export const transferListQueryOptions = (query: StockTransferListQuery) =>
	queryOptions({
		queryKey: transferKeys.list(query),
		queryFn: async () => (await globalServices.stockTransfer.list(query)).data,
		placeholderData: keepPreviousData,
	});

export const transferDetailQueryOptions = (id: string) =>
	queryOptions({
		queryKey: transferKeys.detail(id),
		queryFn: async () => (await globalServices.stockTransfer.get(id)).data,
	});
