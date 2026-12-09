import type { FetchAPI } from "./api";
import type { Page, PageQuery } from "./types";
import type { RoleRef } from "./user-api";

export type RoleStatus = "ACTIVE" | "DEACTIVATED";

export type RoleSummary = {
	id: string;
	/** Có giá trị = vai trò hệ thống (vd SUPER_ADMIN): không xoá / tắt / sửa quyền được */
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
	/** Vai trò người giữ vai trò này được gán cho người khác (cạnh trực tiếp; khi xét quyền thì bắc cầu) */
	grantable_roles: RoleRef[];
};

export type PermissionInfo = {
	code: string;
	description: string;
};

/**
 * Cột sắp xếp được: `name`, `status` (mặc định asc), `created_at`, `updated_at`,
 * `user_count`, `permission_count` (mặc định desc)
 */
export type RoleListQuery = PageQuery & {
	status?: RoleStatus;
};

export type CreateRoleInput = {
	name: string;
	description?: string;
	permission_codes: string[];
	/** Chỉ thêm được vai trò mình gán được (403); không được trỏ chính nó / vai trò hệ thống / tạo vòng (422) */
	grantable_role_ids?: string[];
};

/** `permission_codes` / `grantable_role_ids` thay toàn bộ */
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

	/** ROLE_VIEW */
	list(query: RoleListQuery) {
		return this.http.get<Page<RoleSummary>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<RoleDetail>(`/${id}`);
	}

	/** ROLE_CREATE. Không cấp được quyền mình không có (403) */
	create(input: CreateRoleInput) {
		return this.http.post<RoleDetail>("", input);
	}

	/** ROLE_UPDATE. Vai trò hệ thống: chỉ sửa tên / mô tả (409) */
	update(id: string, input: UpdateRoleInput) {
		return this.http.patch<RoleDetail>(`/${id}`, input);
	}

	/** ROLE_DELETE. 409 nếu là vai trò hệ thống hoặc còn người dùng */
	remove(id: string) {
		return this.http.delete<void>(`/${id}`);
	}

	/** Toàn bộ quyền của hệ thống (ROLE_VIEW), không phân trang */
	permissions() {
		return this.permissionHttp.get<PermissionInfo[]>("");
	}
}
