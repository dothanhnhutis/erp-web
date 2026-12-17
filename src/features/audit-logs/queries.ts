import {
	infiniteQueryOptions,
	keepPreviousData,
	queryOptions,
} from "@tanstack/react-query";
import type { AuditLogQuery } from "#/api/audit-log-api";
import globalServices from "#/api/global";

export const auditKeys = {
	all: ["audit-logs"] as const,
	list: (query: AuditLogQuery) => [...auditKeys.all, "list", query] as const,
	detail: (id: string, changedAt: string) =>
		[...auditKeys.all, "detail", id, changedAt] as const,
	tables: () => [...auditKeys.all, "tables"] as const,
};

export const auditLogsQueryOptions = (query: AuditLogQuery) =>
	infiniteQueryOptions({
		queryKey: auditKeys.list(query),
		queryFn: async ({ pageParam }) =>
			(await globalServices.auditLog.list({ ...query, cursor: pageParam }))
				.data,
		initialPageParam: undefined as string | undefined,
		getNextPageParam: (last) => last.next_cursor ?? undefined,
		placeholderData: keepPreviousData,
	});

export const auditLogDetailQueryOptions = (id: string, changedAt: string) =>
	queryOptions({
		queryKey: auditKeys.detail(id, changedAt),
		queryFn: async () =>
			(await globalServices.auditLog.get(id, changedAt)).data,
		staleTime: Number.POSITIVE_INFINITY,
	});

export const auditTablesQueryOptions = queryOptions({
	queryKey: auditKeys.tables(),
	queryFn: async () => (await globalServices.auditLog.tables()).data,
	staleTime: Number.POSITIVE_INFINITY,
});
