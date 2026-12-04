import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type { StockOpeningListQuery } from "#/api/stock-opening-api";

export const openingKeys = {
	all: ["stock-openings"] as const,
	lists: () => [...openingKeys.all, "list"] as const,
	list: (query: StockOpeningListQuery) =>
		[...openingKeys.lists(), query] as const,
	detail: (id: string) => [...openingKeys.all, "detail", id] as const,
};

export const openingsListQueryOptions = (query: StockOpeningListQuery) =>
	queryOptions({
		queryKey: openingKeys.list(query),
		queryFn: async () => (await globalServices.stockOpening.list(query)).data,
		placeholderData: keepPreviousData,
	});

export const openingDetailQueryOptions = (id: string) =>
	queryOptions({
		queryKey: openingKeys.detail(id),
		queryFn: async () => (await globalServices.stockOpening.get(id)).data,
	});
