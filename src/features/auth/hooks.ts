import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import type { LoginForm } from "#/api/auth-api";
import globalServices from "#/api/global";
import { getHomePath } from "#/config/navigation";
import { authQueryKey, authQueryOptions } from "./queries";

/** Chỉ cho phép redirect tới đường dẫn nội bộ (chặn open redirect như "//evil.com") */
export function getSafeRedirect(
	redirect: string | undefined,
): string | undefined {
	if (!redirect) return undefined;
	if (!redirect.startsWith("/") || redirect.startsWith("//")) return undefined;
	return redirect;
}

export function useLogin({ redirect }: { redirect?: string } = {}) {
	const queryClient = useQueryClient();
	const navigate = useNavigate();

	return useMutation({
		mutationFn: (input: LoginForm) => globalServices.auth.login(input),
		onSuccess: async () => {
			// Lấy user thật từ /me sau khi cookie đã được set.
			// Cache mới này sẽ được requireAuth của trang đích dùng lại.
			const user = await queryClient.query({
				...authQueryOptions,
				staleTime: 0,
			});
			await navigate({
				href: getSafeRedirect(redirect) ?? getHomePath(user),
				replace: true,
			});
		},
	});
}

export function useLogout() {
	const queryClient = useQueryClient();
	const navigate = useNavigate();

	return useMutation({
		mutationFn: () => globalServices.auth.logout(),
		onSettled: async () => {
			// Dù API logout lỗi vẫn xoá phiên phía client
			queryClient.clear();
			queryClient.setQueryData(authQueryKey, null);
			await navigate({ to: "/", replace: true });
		},
	});
}
