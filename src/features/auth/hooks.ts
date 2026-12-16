import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import type { LoginForm } from "#/api/auth-api";
import globalServices from "#/api/global";
import { getHomePath } from "#/config/navigation";
import { authQueryKey, authQueryOptions } from "./queries";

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
			queryClient.clear();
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
			queryClient.clear();
			queryClient.setQueryData(authQueryKey, null);
			await navigate({ to: "/", replace: true });
		},
	});
}
