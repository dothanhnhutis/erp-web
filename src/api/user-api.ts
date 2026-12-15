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
	code: string | null;
};

export type AssignedRole = RoleRef & {
	granted_at: string;
	granted_by: UserRef | null;
};

export type RoleOption = {
	id: string;
	name: string;
	description: string;
	code: string | null;
};

export type User = {
	id: string;
	email: string;
	username: string | null;
	status: UserStatus;
	created_at: string;
	updated_at: string;
	avatar: UserAvatar | null;
	permissions: string[];
	roles: RoleRef[];
};

export type DeviceType = "web" | "desktop" | "mobile";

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
	current: boolean;
};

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

export type UserListQuery = PageQuery & {
	status?: UserStatus;
	role_id?: string;
};

export type CreateUserInput = {
	email: string;
	username?: string;
	role_ids: string[];
};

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

	me() {
		return this.http.get<User>("/me");
	}

	updateMe(input: { username: string }) {
		return this.http.patch<User>("/me", input);
	}

	changePassword(input: ChangePasswordInput) {
		return this.http.put<{ message: string; revoked_sessions: number }>(
			"/me/password",
			input,
		);
	}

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

	revokeMySession(sessionId: string) {
		return this.http.delete<void>(`/me/sessions/${sessionId}`);
	}

	revokeMyOtherSessions() {
		return this.http.post<{ revoked: number }>("/me/sessions/revoke-others");
	}

	list(query: UserListQuery) {
		return this.http.get<Page<UserDetail>>("", { params: query });
	}

	get(id: string) {
		return this.http.get<UserDetail>(`/${id}`);
	}

	assignableRoles() {
		return this.http.get<RoleOption[]>("/assignable-roles");
	}

	create(input: CreateUserInput) {
		return this.http.post<
			Omit<UserDetail, "roles" | "avatar" | "deactivated_at">
		>("", input);
	}

	update(id: string, input: UpdateUserInput) {
		return this.http.patch<UserDetail>(`/${id}`, input);
	}

	setStatus(id: string, status: Exclude<UserStatus, "PENDING_PASSWORD">) {
		return this.http.put<UserDetail>(`/${id}/status`, { status });
	}

	remove(id: string) {
		return this.http.delete<void>(`/${id}`);
	}

	resendActivation(id: string) {
		return this.http.post<{ message: string }>(`/${id}/activation-email`);
	}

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
