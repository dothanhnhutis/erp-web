import { queryOptions } from "@tanstack/react-query";
import { isFetchAPIError } from "#/api/api";
import globalServices from "#/api/global";
import type { User } from "#/api/user-api";

export const authQueryKey = ["auth", "me"] as const;

export const authQueryOptions = queryOptions({
	queryKey: authQueryKey,
	queryFn: async (): Promise<User | null> => {
		try {
			const { data } = await globalServices.user.me();
			return data;
		} catch (error) {
			if (isFetchAPIError(error) && error.status === 401) return null;
			throw error;
		}
	},
	staleTime: 5 * 60_000,
	retry: false,
});
