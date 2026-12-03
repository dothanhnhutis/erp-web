import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type { PurchaseOrderListQuery } from "#/api/purchase-order-api";

export const poKeys = {
	all: ["purchase-orders"] as const,
	lists: () => [...poKeys.all, "list"] as const,
	list: (query: PurchaseOrderListQuery) => [...poKeys.lists(), query] as const,
	detail: (id: string) => [...poKeys.all, "detail", id] as const,
};

export const poListQueryOptions = (query: PurchaseOrderListQuery) =>
	queryOptions({
		queryKey: poKeys.list(query),
		queryFn: async () => (await globalServices.purchaseOrder.list(query)).data,
		placeholderData: keepPreviousData,
	});

export const poDetailQueryOptions = (id: string) =>
	queryOptions({
		queryKey: poKeys.detail(id),
		queryFn: async () => (await globalServices.purchaseOrder.get(id)).data,
	});
