import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import type { CustomerListQuery } from "#/api/customer-api";
import globalServices from "#/api/global";

export const customerKeys = {
	all: ["customers"] as const,
	lists: () => [...customerKeys.all, "list"] as const,
	list: (query: CustomerListQuery) => [...customerKeys.lists(), query] as const,
	detail: (id: string) => [...customerKeys.all, "detail", id] as const,
	addresses: (id: string) => [...customerKeys.detail(id), "addresses"] as const,
};

export const customerListQueryOptions = (query: CustomerListQuery) =>
	queryOptions({
		queryKey: customerKeys.list(query),
		queryFn: async () => (await globalServices.customer.list(query)).data,
		placeholderData: keepPreviousData,
	});

export const customerQueryOptions = (id: string) =>
	queryOptions({
		queryKey: customerKeys.detail(id),
		queryFn: async () => (await globalServices.customer.get(id)).data,
	});

export const customerAddressesQueryOptions = (id: string) =>
	queryOptions({
		queryKey: customerKeys.addresses(id),
		queryFn: async () => (await globalServices.customer.addresses(id)).data,
	});
