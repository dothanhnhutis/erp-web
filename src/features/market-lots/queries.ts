import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type { MarketLotListQuery } from "#/api/lot-api";

export const marketLotKeys = {
	all: ["market-lots"] as const,
	lists: () => [...marketLotKeys.all, "list"] as const,
	list: (query: MarketLotListQuery) =>
		[...marketLotKeys.lists(), query] as const,
	detail: (code: string, itemId?: string) =>
		[...marketLotKeys.all, "detail", code, itemId ?? null] as const,
};

export const marketLotListQueryOptions = (query: MarketLotListQuery) =>
	queryOptions({
		queryKey: marketLotKeys.list(query),
		queryFn: async () => (await globalServices.marketLot.list(query)).data,
		placeholderData: keepPreviousData,
	});

export const marketLotDetailQueryOptions = (code: string, itemId?: string) =>
	queryOptions({
		queryKey: marketLotKeys.detail(code, itemId),
		queryFn: async () =>
			(await globalServices.marketLot.get(code, itemId)).data,
	});
