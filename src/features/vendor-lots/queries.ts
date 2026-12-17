import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type { VendorLotListQuery } from "#/api/vendor-lot-api";

export const vendorLotKeys = {
	all: ["vendor-lots"] as const,
	lists: () => [...vendorLotKeys.all, "list"] as const,
	list: (query: VendorLotListQuery) =>
		[...vendorLotKeys.lists(), query] as const,
	coaName: (itemId: string, vendorId?: string) =>
		[...vendorLotKeys.all, "coa-name", itemId, vendorId ?? null] as const,
	detail: (id: string) => [...vendorLotKeys.all, "detail", id] as const,
};

export const vendorLotsListQueryOptions = (query: VendorLotListQuery) =>
	queryOptions({
		queryKey: vendorLotKeys.list(query),
		queryFn: async () => (await globalServices.vendorLot.list(query)).data,
		placeholderData: keepPreviousData,
	});

export const vendorLotQueryOptions = (id: string) =>
	queryOptions({
		queryKey: vendorLotKeys.detail(id),
		queryFn: async () => (await globalServices.vendorLot.get(id)).data,
	});

export const coaNameSuggestionQueryOptions = (
	itemId: string,
	vendorId?: string,
) =>
	queryOptions({
		queryKey: vendorLotKeys.coaName(itemId, vendorId),
		queryFn: async () =>
			(await globalServices.vendorLot.coaNameSuggestion(itemId, vendorId)).data
				.coa_name,
	});
