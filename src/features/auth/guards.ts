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
	const user = await queryClient.query(authQueryOptions).catch(() => null);
	if (user) {
		throw redirect({ href: getHomePath(user) });
	}
}

export class ForbiddenError extends Error {
	constructor(message = "Bạn không có quyền truy cập trang này") {
		super(message);
		this.name = "ForbiddenError";
	}
}

export async function requirePermission(
	queryClient: QueryClient,
	location: { href: string },
	required: PermissionRequirement,
) {
	const user = await requireAuth(queryClient, location);
	if (!hasPermission(user, required)) throw new ForbiddenError();
	return user;
}
