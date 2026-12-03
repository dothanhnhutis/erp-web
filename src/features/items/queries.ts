import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type { ItemListQuery } from "#/api/item-api";

export const itemKeys = {
	all: ["items"] as const,
	lists: () => [...itemKeys.all, "list"] as const,
	list: (query: ItemListQuery) => [...itemKeys.lists(), query] as const,
	detail: (id: string) => [...itemKeys.all, "detail", id] as const,
	documents: (id: string) => [...itemKeys.detail(id), "documents"] as const,
};

export const itemsListQueryOptions = (query: ItemListQuery) =>
	queryOptions({
		queryKey: itemKeys.list(query),
		queryFn: async () => (await globalServices.item.list(query)).data,
		placeholderData: keepPreviousData,
	});

/** Kèm `units` (mọi đơn vị nhập số lượng được) và `images` */
export const itemDetailQueryOptions = (id: string) =>
	queryOptions({
		queryKey: itemKeys.detail(id),
		queryFn: async () => (await globalServices.item.get(id)).data,
	});

export const itemDocumentsQueryOptions = (id: string) =>
	queryOptions({
		queryKey: itemKeys.documents(id),
		queryFn: async () => (await globalServices.item.documents(id)).data,
	});
