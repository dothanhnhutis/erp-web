import { useMutation, useQueryClient } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type {
	AddCountLineInput,
	CreateStockCountInput,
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

/**
 * Mutation của một phiếu kiểm kê. Thao tác trả về chi tiết → ghi thẳng vào cache.
 * Ghi sổ / huỷ (đã ghi sổ) đổi tồn → làm mới lô và báo cáo kho.
 */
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
			// Không làm mới danh sách mỗi lần nhập số đếm (gõ liên tục) — chỉ ghi chi tiết
			onSuccess: ({ data }) => {
				queryClient.setQueryData(countKeys.detail(id), data);
			},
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
