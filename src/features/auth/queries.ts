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
			// Chỉ 401 mới nghĩa là "chưa đăng nhập". Lỗi mạng / 5xx phải ném ra,
			// nếu không người dùng sẽ bị đá về trang login khi server gặp sự cố.
			if (isFetchAPIError(error) && error.status === 401) return null;
			throw error;
		}
	},
	// Login / logout cập nhật cache chủ động nên không cần refetch /me liên tục.
	staleTime: 5 * 60_000,
	retry: false,
});
