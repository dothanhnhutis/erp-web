import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import type { CustomerReceiptListQuery } from "#/api/customer-receipt-api";
import globalServices from "#/api/global";

export const crKeys = {
	all: ["customer-receipts"] as const,
	lists: () => [...crKeys.all, "list"] as const,
	list: (query: CustomerReceiptListQuery) =>
		[...crKeys.lists(), query] as const,
	detail: (id: string) => [...crKeys.all, "detail", id] as const,
};

export const crListQueryOptions = (query: CustomerReceiptListQuery) =>
	queryOptions({
		queryKey: crKeys.list(query),
		queryFn: async () =>
			(await globalServices.customerReceipt.list(query)).data,
		placeholderData: keepPreviousData,
	});

export const crDetailQueryOptions = (id: string) =>
	queryOptions({
		queryKey: crKeys.detail(id),
		queryFn: async () => (await globalServices.customerReceipt.get(id)).data,
	});
