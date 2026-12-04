import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type { GoodsReceiptListQuery } from "#/api/goods-receipt-api";

export const grKeys = {
	all: ["goods-receipts"] as const,
	lists: () => [...grKeys.all, "list"] as const,
	list: (query: GoodsReceiptListQuery) => [...grKeys.lists(), query] as const,
	detail: (id: string) => [...grKeys.all, "detail", id] as const,
};

export const grListQueryOptions = (query: GoodsReceiptListQuery) =>
	queryOptions({
		queryKey: grKeys.list(query),
		queryFn: async () => (await globalServices.goodsReceipt.list(query)).data,
		placeholderData: keepPreviousData,
	});

export const grDetailQueryOptions = (id: string) =>
	queryOptions({
		queryKey: grKeys.detail(id),
		queryFn: async () => (await globalServices.goodsReceipt.get(id)).data,
	});
