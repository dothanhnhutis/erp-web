import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type { ItemPriceQuery, PriceHistoryQuery } from "#/api/item-price-api";

export const itemPriceKeys = {
	all: ["item-prices"] as const,
	list: (query: ItemPriceQuery) =>
		[...itemPriceKeys.all, "list", query] as const,
	history: (itemId: string, query: PriceHistoryQuery) =>
		[...itemPriceKeys.all, "history", itemId, query] as const,
	lastOrder: (itemId: string, vendorId: string) =>
		[...itemPriceKeys.all, "last-order", itemId, vendorId] as const,
};

export const itemPriceListQueryOptions = (query: ItemPriceQuery) =>
	queryOptions({
		queryKey: itemPriceKeys.list(query),
		queryFn: async () => (await globalServices.itemPrice.list(query)).data,
		placeholderData: keepPreviousData,
	});

export const priceHistoryQueryOptions = (
	itemId: string,
	query: PriceHistoryQuery,
) =>
	queryOptions({
		queryKey: itemPriceKeys.history(itemId, query),
		queryFn: async () =>
			(await globalServices.itemPrice.history(itemId, query)).data,
		placeholderData: keepPreviousData,
	});

export const lastOrderPriceQueryOptions = (itemId: string, vendorId: string) =>
	queryOptions({
		queryKey: itemPriceKeys.lastOrder(itemId, vendorId),
		queryFn: () => globalServices.itemPrice.lastOrder(itemId, vendorId),
		staleTime: 60_000,
	});
