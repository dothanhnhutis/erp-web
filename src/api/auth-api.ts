import * as z from "zod";
import { describeUserAgent } from "#/lib/format";
import type { FetchAPI } from "./api";

export const loginSchema = z.object({
	email: z.email(),
	password: z.string(),
});

export type LoginForm = z.infer<typeof loginSchema>;
export type LoginRes = {
	access_token_expires_at: string;
	refresh_token_expires_at: string;
};

export type MessageRes = { message: string };

export type ActivationInfo = {
	email: string;
	username: string | null;
};

export type ActivateInput = {
	token: string;
	password: string;
	username?: string;
};

export default class AuthApi {
	constructor(private readonly http: FetchAPI) {}

	login(input: LoginForm) {
		return this.http.post<LoginRes>(
			"/login",
			{
				...input,
				device_type: "web",
				device_name: describeUserAgent(navigator.userAgent),
				app_version: "v0.0.1",
			},
			{ skipAuthRefresh: true },
		);
	}

	refreshToken() {
		return this.http.post<LoginRes>("/refresh-token", undefined, {
			skipAuthRefresh: true,
		});
	}

	logout() {
		return this.http.post<void>("/logout", undefined, {
			skipAuthRefresh: true,
		});
	}

	forgotPassword(email: string) {
		return this.http.post<MessageRes>(
			"/forgot-password",
			{ email },
			{ skipAuthRefresh: true },
		);
	}

	checkResetToken(token: string) {
		return this.http.post<{ email: string }>(
			"/reset-password/check",
			{ token },
			{ skipAuthRefresh: true },
		);
	}

	resetPassword(input: { token: string; password: string }) {
		return this.http.post<MessageRes>("/reset-password", input, {
			skipAuthRefresh: true,
		});
	}

	checkActivationToken(token: string) {
		return this.http.post<ActivationInfo>(
			"/activate/check",
			{ token },
			{ skipAuthRefresh: true },
		);
	}

	activate(input: ActivateInput) {
		return this.http.post<MessageRes>("/activate", input, {
			skipAuthRefresh: true,
		});
	}
}
