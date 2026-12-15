import type { FetchAPI } from "./api";
import type { Page, PageQuery } from "./types";
import type { RoleRef } from "./user-api";

export type RoleStatus = "ACTIVE" | "DEACTIVATED";

export type RoleSummary = {
	id: string;
	code: string | null;
	name: string;
	description: string;
	status: RoleStatus;
	is_system: boolean;
	permission_count: number;
	user_count: number;
	created_at: string;
	updated_at: string;
};

export type RoleDetail = RoleSummary & {
	permission_codes: string[];
	grantable_roles: RoleRef[];
};

export type PermissionInfo = {
	code: string;
	description: string;
};

export type RoleListQuery = PageQuery & {
	status?: RoleStatus;
};

export type CreateRoleInput = {
	name: string;
	description?: string;
	permission_codes: string[];
	grantable_role_ids?: string[];
};

export type UpdateRoleInput = {
	name?: string;
	description?: string;
	status?: RoleStatus;
	permission_codes?: string[];
	grantable_role_ids?: string[];
};

export default class RoleApi {
	constructor(
		private readonly http: FetchAPI,
		private readonly permissionHttp: FetchAPI,
	) {}

	list(query: RoleListQuery) {
		return this.http.get<Page<RoleSummary>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<RoleDetail>(`/${id}`);
	}

	create(input: CreateRoleInput) {
		return this.http.post<RoleDetail>("", input);
	}

	update(id: string, input: UpdateRoleInput) {
		return this.http.patch<RoleDetail>(`/${id}`, input);
	}

	remove(id: string) {
		return this.http.delete<void>(`/${id}`);
	}

	permissions() {
		return this.permissionHttp.get<PermissionInfo[]>("");
	}
}
