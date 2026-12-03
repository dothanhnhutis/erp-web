import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type { VendorItemListQuery, VendorListQuery } from "#/api/vendor-api";

export const vendorKeys = {
	all: ["vendors"] as const,
	lists: () => [...vendorKeys.all, "list"] as const,
	list: (query: VendorListQuery) => [...vendorKeys.lists(), query] as const,
	detail: (id: string) => [...vendorKeys.all, "detail", id] as const,
	items: (id: string) => [...vendorKeys.detail(id), "items"] as const,
	itemList: (id: string, query: VendorItemListQuery) =>
		[...vendorKeys.items(id), query] as const,
};

export const vendorsListQueryOptions = (query: VendorListQuery) =>
	queryOptions({
		queryKey: vendorKeys.list(query),
		queryFn: async () => (await globalServices.vendor.list(query)).data,
		placeholderData: keepPreviousData,
	});

export const vendorQueryOptions = (id: string) =>
	queryOptions({
		queryKey: vendorKeys.detail(id),
		queryFn: async () => (await globalServices.vendor.get(id)).data,
	});

export const vendorItemsQueryOptions = (
	id: string,
	query: VendorItemListQuery,
) =>
	queryOptions({
		queryKey: vendorKeys.itemList(id, query),
		queryFn: async () => (await globalServices.vendor.items(id, query)).data,
		placeholderData: keepPreviousData,
	});
