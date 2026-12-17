import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type { SalesOrderListQuery } from "#/api/sales-order-api";

export const soKeys = {
	all: ["sales-orders"] as const,
	lists: () => [...soKeys.all, "list"] as const,
	list: (query: SalesOrderListQuery) => [...soKeys.lists(), query] as const,
	detail: (id: string) => [...soKeys.all, "detail", id] as const,
	availability: (id: string) => [...soKeys.detail(id), "availability"] as const,
};

export const soListQueryOptions = (query: SalesOrderListQuery) =>
	queryOptions({
		queryKey: soKeys.list(query),
		queryFn: async () => (await globalServices.salesOrder.list(query)).data,
		placeholderData: keepPreviousData,
	});

export const soDetailQueryOptions = (id: string) =>
	queryOptions({
		queryKey: soKeys.detail(id),
		queryFn: async () => (await globalServices.salesOrder.get(id)).data,
	});

export const soAvailabilityQueryOptions = (id: string) =>
	queryOptions({
		queryKey: soKeys.availability(id),
		queryFn: async () =>
			(await globalServices.salesOrder.availability(id)).data,
	});
