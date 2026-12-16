import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isStaleError } from "#/api/api";
import globalServices from "#/api/global";
import type {
	AddCountLineInput,
	CreateStockCountInput,
	ScanCountPackageInput,
	StockCountDetail,
	UpdateCountLineInput,
	UpdateStockCountInput,
} from "#/api/stock-count-api";
import { lotKeys } from "#/features/lots/queries";
import { stockKeys } from "#/features/stock-reports/queries";
import { countKeys } from "./queries";

export function useCreateCount() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (input: CreateStockCountInput) =>
			globalServices.stockCount.create(input),
		onSuccess: ({ data }) => {
			queryClient.setQueryData(countKeys.detail(data.id), data);
			return queryClient.invalidateQueries({ queryKey: countKeys.lists() });
		},
	});
}

export function useCountMutations(id: string) {
	const queryClient = useQueryClient();
	const api = globalServices.stockCount;
	const apply = (detail: StockCountDetail) => {
		queryClient.setQueryData(countKeys.detail(id), detail);
		return queryClient.invalidateQueries({ queryKey: countKeys.lists() });
	};
	const applyStock = (detail: StockCountDetail) => {
		void queryClient.invalidateQueries({ queryKey: lotKeys.all });
		void queryClient.invalidateQueries({ queryKey: stockKeys.all });
		return apply(detail);
	};

	return {
		update: useMutation({
			mutationFn: (input: UpdateStockCountInput) => api.update(id, input),
			onSuccess: ({ data }) => apply(data),
		}),
		start: useMutation({
			mutationFn: () => api.start(id),
			onSuccess: ({ data }) => apply(data),
		}),
		addLine: useMutation({
			mutationFn: (input: AddCountLineInput) => api.addLine(id, input),
			onSuccess: ({ data }) => apply(data),
		}),
		updateLine: useMutation({
			mutationFn: ({
				lineId,
				input,
			}: {
				lineId: string;
				input: UpdateCountLineInput;
			}) => api.updateLine(id, lineId, input),
			onSuccess: ({ data }) => {
				queryClient.setQueryData(countKeys.detail(id), data);
			},
			onError: (error) =>
				isStaleError(error)
					? queryClient.invalidateQueries({ queryKey: countKeys.detail(id) })
					: undefined,
		}),
		scanPackage: useMutation({
			mutationFn: (input: ScanCountPackageInput) => api.scanPackage(id, input),
			onSuccess: ({ data }) => {
				queryClient.setQueryData(countKeys.detail(id), data.count);
			},
			onError: () =>
				queryClient.invalidateQueries({ queryKey: countKeys.detail(id) }),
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
				queryClient.removeQueries({ queryKey: countKeys.detail(id) });
				return queryClient.invalidateQueries({ queryKey: countKeys.lists() });
			},
		}),
	};
}
