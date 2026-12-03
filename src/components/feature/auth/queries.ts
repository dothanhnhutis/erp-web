// features/auth/queries.ts

import { queryOptions } from "@tanstack/react-query";
import { FetchAPIError } from "#/api/api";
import globalServices from "#/api/global";
import type { User } from "#/api/user-api";

export const authQueryOptions = queryOptions({
	queryKey: ["auth", "me"] as const,
	queryFn: async (): Promise<User | null> => {
		try {
			const { data } = await globalServices.user.me();
			return data;
		} catch (error) {
			if (error instanceof FetchAPIError) {
			}
			return null;
		}
	},
	staleTime: 5_000,
});
