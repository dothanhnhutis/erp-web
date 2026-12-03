import * as z from "zod";

// Khớp luật của erp-be: mật khẩu 8..128 ký tự, tên hiển thị ≤100 ký tự.

const PASSWORD_LENGTH_MESSAGE = "Mật khẩu phải dài từ 8 đến 128 ký tự";

export const passwordSchema = z
	.string()
	.min(8, PASSWORD_LENGTH_MESSAGE)
	.max(128, PASSWORD_LENGTH_MESSAGE);

export const usernameSchema = z
	.string()
	.trim()
	.max(100, "Tên hiển thị tối đa 100 ký tự");

/** Mật khẩu mới + nhập lại */
export const newPasswordSchema = z
	.object({
		password: passwordSchema,
		confirmPassword: z.string(),
	})
	.refine((data) => data.password === data.confirmPassword, {
		message: "Mật khẩu nhập lại không khớp",
		path: ["confirmPassword"],
	});
