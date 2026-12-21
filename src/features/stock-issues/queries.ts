import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type { StockIssueListQuery } from "#/api/stock-issue-api";

export const issueKeys = {
	all: ["stock-issues"] as const,
	lists: () => [...issueKeys.all, "list"] as const,
	list: (query: StockIssueListQuery) => [...issueKeys.lists(), query] as const,
	detail: (id: string) => [...issueKeys.all, "detail", id] as const,
};

export const issueListQueryOptions = (query: StockIssueListQuery) =>
	queryOptions({
		queryKey: issueKeys.list(query),
		queryFn: async () => (await globalServices.stockIssue.list(query)).data,
		placeholderData: keepPreviousData,
	});

export const issueDetailQueryOptions = (id: string) =>
	queryOptions({
		queryKey: issueKeys.detail(id),
		queryFn: async () => (await globalServices.stockIssue.get(id)).data,
	});

export const deliveryNoteQueryOptions = (id: string) =>
	queryOptions({
		queryKey: [...issueKeys.detail(id), "delivery-note"] as const,
		queryFn: async () =>
			(await globalServices.stockIssue.deliveryNote(id)).data,
	});
