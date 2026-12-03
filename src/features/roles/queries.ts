import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type { RoleListQuery } from "#/api/role-api";

export const roleKeys = {
	all: ["roles"] as const,
	lists: () => [...roleKeys.all, "list"] as const,
	list: (query: RoleListQuery) => [...roleKeys.lists(), query] as const,
	active: () => [...roleKeys.all, "active"] as const,
	detail: (id: string) => [...roleKeys.all, "detail", id] as const,
	permissions: ["permissions"] as const,
};

export const rolesListQueryOptions = (query: RoleListQuery) =>
	queryOptions({
		queryKey: roleKeys.list(query),
		queryFn: async () => (await globalServices.role.list(query)).data,
		placeholderData: keepPreviousData,
	});

export const roleDetailQueryOptions = (id: string) =>
	queryOptions({
		queryKey: roleKeys.detail(id),
		queryFn: async () => (await globalServices.role.get(id)).data,
	});

/** Vai trò đang hoạt động để gán cho người dùng (cần ROLE_VIEW) */
export const activeRolesQueryOptions = queryOptions({
	queryKey: roleKeys.active(),
	queryFn: async () =>
		(
			await globalServices.role.list({
				status: "ACTIVE",
				page_size: 100,
				sort: "name:asc",
			})
		).data.items,
	staleTime: 60_000,
});

/** Danh sách quyền gần như không đổi khi app đang chạy */
export const permissionsQueryOptions = queryOptions({
	queryKey: roleKeys.permissions,
	queryFn: async () => (await globalServices.role.permissions()).data,
	staleTime: Number.POSITIVE_INFINITY,
});
