import type { QueryClient } from "@tanstack/react-query";
import { redirect } from "@tanstack/react-router";

import { getHomePath } from "#/config/navigation";
import { hasPermission, type PermissionRequirement } from "./permissions";
import { authQueryOptions } from "./queries";

export async function requireAuth(
	queryClient: QueryClient,
	location: { href: string },
) {
	const user = await queryClient.query(authQueryOptions);
	if (!user) {
		throw redirect({
			to: "/",
			search: {
				redirect: location.href,
			},
		});
	}

	return user;
}

export async function requireGuest(queryClient: QueryClient) {
	// Trang dành cho khách (login, quên mật khẩu...) vẫn phải hiển thị được khi
	// server tắt / lỗi mạng: không xác định được phiên thì coi như chưa đăng nhập.
	// Lỗi kết nối sẽ được báo khi người dùng submit form.
	const user = await queryClient.query(authQueryOptions).catch(() => null);
	if (user) {
		throw redirect({ href: getHomePath(user) });
	}
}

/** Người dùng đã đăng nhập nhưng thiếu quyền vào trang (hiển thị bởi RouteError) */
export class ForbiddenError extends Error {
	constructor(message = "Bạn không có quyền truy cập trang này") {
		super(message);
		this.name = "ForbiddenError";
	}
}

/**
 * Dùng trong `beforeLoad` của route con:
 * `beforeLoad: ({ context, location }) => requirePermission(context.queryClient, location, "USER_VIEW")`
 */
export async function requirePermission(
	queryClient: QueryClient,
	location: { href: string },
	required: PermissionRequirement,
) {
	const user = await requireAuth(queryClient, location);
	if (!hasPermission(user, required)) throw new ForbiddenError();
	return user;
}
