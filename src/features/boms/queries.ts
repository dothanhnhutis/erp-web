import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import type { BomListQuery } from "#/api/bom-api";
import globalServices from "#/api/global";

export const bomKeys = {
	all: ["boms"] as const,
	lists: () => [...bomKeys.all, "list"] as const,
	list: (query: BomListQuery) => [...bomKeys.lists(), query] as const,
	detail: (id: string) => [...bomKeys.all, "detail", id] as const,
};

export const bomListQueryOptions = (query: BomListQuery) =>
	queryOptions({
		queryKey: bomKeys.list(query),
		queryFn: async () => (await globalServices.bom.list(query)).data,
		placeholderData: keepPreviousData,
	});

export const bomDetailQueryOptions = (id: string) =>
	queryOptions({
		queryKey: bomKeys.detail(id),
		queryFn: async () => (await globalServices.bom.get(id)).data,
	});
