import {
	type QueryKey,
	useMutation,
	useQueryClient,
} from "@tanstack/react-query";
import { stockKeys } from "#/features/stock-reports/queries";

type Res<D> = Promise<{ data: D }>;

export type StockDocApi<D, U, L, UL> = {
	update: (id: string, input: U) => Res<D>;
	addLine: (id: string, input: L) => Res<D>;
	updateLine: (id: string, lineId: string, input: UL) => Res<D>;
	removeLine: (id: string, lineId: string) => Res<void>;
	post: (id: string) => Res<D>;
	cancel: (id: string, reason: string) => Res<D>;
	remove: (id: string) => Res<void>;
};

export type StockDocKeys = {
	lists: () => QueryKey;
	detail: (id: string) => QueryKey;
};

export function useStockDocMutations<D, U, L, UL>(
	api: StockDocApi<D, U, L, UL>,
	keys: StockDocKeys,
	id: string,
	affects: QueryKey[] = [],
) {
	const queryClient = useQueryClient();
	const apply = (detail?: D) => {
		if (detail) queryClient.setQueryData(keys.detail(id), detail);
		else void queryClient.invalidateQueries({ queryKey: keys.detail(id) });
		return queryClient.invalidateQueries({ queryKey: keys.lists() });
	};
	const applyStock = (detail: D) => {
		for (const key of [stockKeys.all, ...affects])
			void queryClient.invalidateQueries({ queryKey: key });
		return apply(detail);
	};

	return {
		update: useMutation({
			mutationFn: (input: U) => api.update(id, input),
			onSuccess: ({ data }) => apply(data),
		}),
		addLine: useMutation({
			mutationFn: (input: L) => api.addLine(id, input),
			onSuccess: ({ data }) => apply(data),
		}),
		updateLine: useMutation({
			mutationFn: ({ lineId, input }: { lineId: string; input: UL }) =>
				api.updateLine(id, lineId, input),
			onSuccess: ({ data }) => apply(data),
		}),
		removeLine: useMutation({
			mutationFn: (lineId: string) => api.removeLine(id, lineId),
			onSuccess: () => apply(),
		}),
		post: useMutation({
			mutationFn: () => api.post(id),
			onSuccess: ({ data }) => applyStock(data),
		}),
		cancel: useMutation({
			mutationFn: (reason: string) => api.cancel(id, reason),
			onSuccess: ({ data }) => applyStock(data),
		}),
		remove: useMutation({
			mutationFn: () => api.remove(id),
			onSuccess: () => {
				queryClient.removeQueries({ queryKey: keys.detail(id) });
				return queryClient.invalidateQueries({ queryKey: keys.lists() });
			},
		}),
	};
}
