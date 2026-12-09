import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type { UserListQuery } from "#/api/user-api";

export const userKeys = {
	all: ["users"] as const,
	lists: () => [...userKeys.all, "list"] as const,
	list: (query: UserListQuery) => [...userKeys.lists(), query] as const,
	detail: (id: string) => [...userKeys.all, "detail", id] as const,
	assignableRoles: () => [...userKeys.all, "assignable-roles"] as const,
	sessions: (id: string) =>
		[...userKeys.all, "detail", id, "sessions"] as const,
};

export const usersListQueryOptions = (query: UserListQuery) =>
	queryOptions({
		queryKey: userKeys.list(query),
		queryFn: async () => (await globalServices.user.list(query)).data,
		placeholderData: keepPreviousData,
	});

export const userDetailQueryOptions = (id: string) =>
	queryOptions({
		queryKey: userKeys.detail(id),
		queryFn: async () => (await globalServices.user.get(id)).data,
	});

export const userSessionsQueryOptions = (id: string) =>
	queryOptions({
		queryKey: userKeys.sessions(id),
		queryFn: async () => (await globalServices.user.sessions(id)).data,
	});

/** Vai trò mình gán được cho người khác (cần USER_ROLE_ASSIGN, không cần ROLE_VIEW) */
export const assignableRolesQueryOptions = queryOptions({
	queryKey: userKeys.assignableRoles(),
	queryFn: async () => (await globalServices.user.assignableRoles()).data,
	staleTime: 60_000,
});
