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

/** `POST /auth/activate/check`: thông tin để điền sẵn form kích hoạt */
export type ActivationInfo = {
	email: string;
	/** Tên admin đã nhập khi tạo user; null → bắt buộc người dùng nhập */
	username: string | null;
};

export type ActivateInput = {
	token: string;
	password: string;
	username?: string;
};

export default class AuthApi {
	constructor(private readonly http: FetchAPI) {}

	// Tầng API không bắt lỗi: FetchAPIError được ném ra để query/UI tự quyết định cách xử lý.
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

	/** Đổi refresh token (cookie httpOnly, path /api/v1/auth) lấy access token mới */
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

	// ---- Các route công khai: token nằm trong body (không lộ ra access log) ----
	// Đặt skipAuthRefresh: người dùng chưa đăng nhập, 401 không có ý nghĩa refresh.

	/** Luôn trả 202 dù email có tồn tại hay không (chống dò email) */
	forgotPassword(email: string) {
		return this.http.post<MessageRes>(
			"/forgot-password",
			{ email },
			{ skipAuthRefresh: true },
		);
	}

	/** Link hợp lệ → `{email}`; hết hạn / sai → 422 */
	checkResetToken(token: string) {
		return this.http.post<{ email: string }>(
			"/reset-password/check",
			{ token },
			{ skipAuthRefresh: true },
		);
	}

	/** Thành công → mọi phiên đăng nhập của user bị thu hồi */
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

	/** Kích hoạt xong KHÔNG tự đăng nhập → chuyển về trang login */
	activate(input: ActivateInput) {
		return this.http.post<MessageRes>("/activate", input, {
			skipAuthRefresh: true,
		});
	}
}
