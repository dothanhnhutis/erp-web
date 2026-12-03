// features/auth/guards.ts

import type { QueryClient } from "@tanstack/react-query";
import { redirect } from "@tanstack/react-router";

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
	const user = await queryClient.query(authQueryOptions);
	if (user) {
		throw redirect({
			to: "/users",
		});
	}
}

// export async function requireAdmin(
//   queryClient: QueryClient,
//   location: { href: string },
// ) {
//   const user = await requireAuth(queryClient, location);

//   if (user.role !== "ADMIN") {
//     throw redirect({
//       to: "/",
//     });
//   }

//   return user;
// }
