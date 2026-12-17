import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import type { CustomerReturnListQuery } from "#/api/customer-return-api";
import globalServices from "#/api/global";

export const returnKeys = {
	all: ["customer-returns"] as const,
	lists: () => [...returnKeys.all, "list"] as const,
	list: (query: CustomerReturnListQuery) =>
		[...returnKeys.lists(), query] as const,
	detail: (id: string) => [...returnKeys.all, "detail", id] as const,
	returnables: () => [...returnKeys.all, "returnable"] as const,
	returnable: (issueId: string) =>
		[...returnKeys.returnables(), issueId] as const,
};

export const returnListQueryOptions = (query: CustomerReturnListQuery) =>
	queryOptions({
		queryKey: returnKeys.list(query),
		queryFn: async () => (await globalServices.customerReturn.list(query)).data,
		placeholderData: keepPreviousData,
	});

export const returnDetailQueryOptions = (id: string) =>
	queryOptions({
		queryKey: returnKeys.detail(id),
		queryFn: async () => (await globalServices.customerReturn.get(id)).data,
	});

export const returnableQueryOptions = (issueId: string) =>
	queryOptions({
		queryKey: returnKeys.returnable(issueId),
		queryFn: async () =>
			(await globalServices.customerReturn.returnable(issueId)).data,
	});
