import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type { LotListQuery, TraceDirection } from "#/api/lot-api";

export const lotKeys = {
	all: ["lots"] as const,
	lists: () => [...lotKeys.all, "list"] as const,
	list: (query: LotListQuery) => [...lotKeys.lists(), query] as const,
	detail: (id: string) => [...lotKeys.all, "detail", id] as const,
	movements: (id: string, page: number, pageSize: number) =>
		[...lotKeys.detail(id), "movements", { page, pageSize }] as const,
	trace: (id: string, direction: TraceDirection) =>
		[...lotKeys.detail(id), "trace", direction] as const,
	packages: (id: string) => [...lotKeys.detail(id), "packages"] as const,
};

export const lotsListQueryOptions = (query: LotListQuery) =>
	queryOptions({
		queryKey: lotKeys.list(query),
		queryFn: async () => (await globalServices.lot.list(query)).data,
		placeholderData: keepPreviousData,
	});

export const lotDetailQueryOptions = (id: string) =>
	queryOptions({
		queryKey: lotKeys.detail(id),
		queryFn: async () => (await globalServices.lot.get(id)).data,
	});

export const lotMovementsQueryOptions = (
	id: string,
	page: number,
	pageSize: number,
) =>
	queryOptions({
		queryKey: lotKeys.movements(id, page, pageSize),
		queryFn: async () =>
			(await globalServices.lot.movements(id, { page, page_size: pageSize }))
				.data,
		placeholderData: keepPreviousData,
	});

export const lotTraceQueryOptions = (id: string, direction: TraceDirection) =>
	queryOptions({
		queryKey: lotKeys.trace(id, direction),
		queryFn: async () => (await globalServices.lot.trace(id, direction)).data,
	});

export const lotPackagesQueryOptions = (id: string) =>
	queryOptions({
		queryKey: lotKeys.packages(id),
		queryFn: async () => (await globalServices.lot.packages(id)).data,
	});
