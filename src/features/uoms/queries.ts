import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type { UomListQuery } from "#/api/uom-api";

export const uomKeys = {
	all: ["uoms"] as const,
	lists: () => [...uomKeys.all, "list"] as const,
	list: (query: UomListQuery) => [...uomKeys.lists(), query] as const,
	detail: (id: string) => [...uomKeys.all, "detail", id] as const,
};

export const uomsListQueryOptions = (query: UomListQuery) =>
	queryOptions({
		queryKey: uomKeys.list(query),
		queryFn: async () => (await globalServices.uom.list(query)).data,
		placeholderData: keepPreviousData,
	});

export const uomQueryOptions = (id: string) =>
	queryOptions({
		queryKey: uomKeys.detail(id),
		queryFn: async () => (await globalServices.uom.get(id)).data,
	});
