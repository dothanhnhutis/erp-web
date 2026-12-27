import {
	type QueryKey,
	useMutation,
	useQueryClient,
} from "@tanstack/react-query";
import { isStaleError } from "#/api/api";
import { type DocKeys, releaseCheckKeys } from "./queries";

export function useDocMutation<D extends { id: string }, V = void>(
	keys: DocKeys,
	mutationFn: (input: V) => Promise<{ data: D }>,
	also: QueryKey[] = [],
) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn,
		onSuccess: ({ data }) => {
			queryClient.setQueryData(keys.detail(data.id), data);
			for (const queryKey of [releaseCheckKeys.all, ...also])
				void queryClient.invalidateQueries({ queryKey });
			return queryClient.invalidateQueries({ queryKey: keys.lists() });
		},
		onError: (error) =>
			isStaleError(error)
				? queryClient.invalidateQueries({ queryKey: keys.all })
				: undefined,
	});
}

export function useDocRemoval(
	keys: DocKeys,
	id: string,
	remove: () => Promise<unknown>,
) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: remove,
		onSuccess: () => {
			queryClient.removeQueries({ queryKey: keys.detail(id) });
			return queryClient.invalidateQueries({ queryKey: keys.lists() });
		},
	});
}
