import type { FetchAPI } from "./api";
import type { Page, PageQuery, UserRef } from "./types";

export type UserAvatar = {
	url: string;
	thumbnail_url: string;
};

export type UserStatus = "ACTIVE" | "DEACTIVATED" | "PENDING_PASSWORD";

export type RoleRef = {
	id: string;
	name: string;
	/** Có giá trị = vai trò hệ thống (vd SUPER_ADMIN) */
	code: string | null;
};

/** Vai trò user đang giữ, kèm ai gán và gán lúc nào */
export type AssignedRole = RoleRef & {
	granted_at: string;
	/** `null` = gán trước khi có thông tin người gán, hoặc do hệ thống */
	granted_by: UserRef | null;
};

/** Một vai trò người gọi gán được (`GET /users/assignable-roles`) */
export type RoleOption = {
	id: string;
	name: string;
	description: string;
	/** Có giá trị = vai trò hệ thống (chỉ Super Admin thấy) */
	code: string | null;
};

/** `GET /users/me` */
export type User = {
	id: string;
	email: string;
	username: string | null;
	status: UserStatus;
	created_at: string;
	updated_at: string;
	avatar: UserAvatar | null;
	/** Mã quyền đang có hiệu lực (gộp từ mọi vai trò ACTIVE), sắp theo chữ cái */
	permissions: string[];
	/** Các vai trò ACTIVE đang được gán */
	roles: RoleRef[];
};

export type DeviceType = "web" | "desktop" | "mobile";

/** Phiên đăng nhập (`GET /users/me/sessions`) */
export type Session = {
	id: string;
	device_name: string | null;
	device_type: DeviceType;
	app_version: string | null;
	ip_address: string | null;
	user_agent: string | null;
	created_at: string;
	last_seen_at: string;
	expires_at: string;
	/** Phiên của chính trình duyệt đang dùng */
	current: boolean;
};

/** User kèm vai trò: danh sách, chi tiết, kết quả sửa (quản trị) */
export type UserDetail = {
	id: string;
	email: string;
	username: string | null;
	status: UserStatus;
	roles: AssignedRole[];
	deactivated_at: string | null;
	created_at: string;
	updated_at: string;
	avatar: UserAvatar | null;
};

/** Cột sắp xếp được: `created_at`, `updated_at` (mặc định desc), `email`, `username`, `status` */
export type UserListQuery = PageQuery & {
	status?: UserStatus;
	role_id?: string;
};

export type CreateUserInput = {
	email: string;
	username?: string;
	role_ids: string[];
};

/** Ít nhất một trường; `role_ids` thay toàn bộ vai trò */
export type UpdateUserInput = {
	username?: string;
	role_ids?: string[];
};

export type ChangePasswordInput = {
	current_password: string;
	new_password: string;
};

export default class UserApi {
	constructor(private readonly http: FetchAPI) {}

	// ---- Tài khoản của tôi ----

	me() {
		return this.http.get<User>("/me");
	}

	/** `username` rỗng = giữ nguyên */
	updateMe(input: { username: string }) {
		return this.http.patch<User>("/me", input);
	}

	/** Giữ phiên hiện tại, đăng xuất mọi thiết bị khác */
	changePassword(input: ChangePasswordInput) {
		return this.http.put<{ message: string; revoked_sessions: number }>(
			"/me/password",
			input,
		);
	}

	/** JPEG/PNG/WebP ≤5MB, tối thiểu 128×128px; BE cắt vuông và nén lại */
	uploadAvatar(file: File) {
		const form = new FormData();
		form.append("file", file);
		return this.http.put<UserAvatar>("/me/avatar", form);
	}

	deleteAvatar() {
		return this.http.delete<void>("/me/avatar");
	}

	mySessions() {
		return this.http.get<Session[]>("/me/sessions");
	}

	/** Không thu hồi được phiên hiện tại (422) → dùng đăng xuất */
	revokeMySession(sessionId: string) {
		return this.http.delete<void>(`/me/sessions/${sessionId}`);
	}

	revokeMyOtherSessions() {
		return this.http.post<{ revoked: number }>("/me/sessions/revoke-others");
	}

	// ---- Quản trị người dùng ----
	// BE chặn (403): thao tác lên chính mình, lên user đang giữ vai trò mình không gán được
	// (kể cả người cùng vai trò), gán vai trò ngoài phạm vi. 409: làm mất Super Admin cuối cùng.

	/** USER_VIEW */
	list(query: UserListQuery) {
		return this.http.get<Page<UserDetail>>("", { params: query });
	}

	/** USER_VIEW */
	get(id: string) {
		return this.http.get<UserDetail>(`/${id}`);
	}

	/** USER_ROLE_ASSIGN. Vai trò mình gán được (bắc cầu); Super Admin gán được mọi vai trò */
	assignableRoles() {
		return this.http.get<RoleOption[]>("/assignable-roles");
	}

	/** USER_CREATE (+ USER_ROLE_ASSIGN nếu có `role_ids`). User mới ở trạng thái PENDING_PASSWORD, email mời được gửi ngầm */
	create(input: CreateUserInput) {
		// Path rỗng: BE chỉ khớp `/users`, không khớp `/users/` (404)
		return this.http.post<
			Omit<UserDetail, "roles" | "avatar" | "deactivated_at">
		>("", input);
	}

	/** `username` cần USER_UPDATE, `role_ids` cần USER_ROLE_ASSIGN */
	update(id: string, input: UpdateUserInput) {
		return this.http.patch<UserDetail>(`/${id}`, input);
	}

	/** USER_DEACTIVATE. Vô hiệu hoá → thu hồi mọi phiên của user đó */
	setStatus(id: string, status: Exclude<UserStatus, "PENDING_PASSWORD">) {
		return this.http.put<UserDetail>(`/${id}/status`, { status });
	}

	/** USER_DELETE (xoá mềm, thu hồi mọi phiên) */
	remove(id: string) {
		return this.http.delete<void>(`/${id}`);
	}

	/** USER_CREATE. 409 nếu đã kích hoạt; 429 nếu vừa gửi (< 60s, có Retry-After) */
	resendActivation(id: string) {
		return this.http.post<{ message: string }>(`/${id}/activation-email`);
	}

	/** USER_SESSION_REVOKE */
	sessions(id: string) {
		return this.http.get<Session[]>(`/${id}/sessions`);
	}

	revokeSession(id: string, sessionId: string) {
		return this.http.delete<void>(`/${id}/sessions/${sessionId}`);
	}

	revokeAllSessions(id: string) {
		return this.http.delete<{ revoked: number }>(`/${id}/sessions`);
	}
}
