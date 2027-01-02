import { useMutation, useQueryClient } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type { WeighInput, Weighing } from "#/api/production-order-api";
import { lotKeys } from "#/features/lots/queries";
import { productionOrderKeys } from "#/features/production-orders/queries";
import { scanKeys } from "#/features/scan/use-scan-resolver";
import { issueKeys } from "#/features/stock-issues/queries";
import { stockKeys } from "#/features/stock-reports/queries";

export function useWeighingMutations(orderId: string) {
	const queryClient = useQueryClient();
	const api = globalServices.productionOrder;
	const apply = (weighing: Weighing) => {
		queryClient.setQueryData(productionOrderKeys.weighing(orderId), weighing);
		void queryClient.invalidateQueries({
			queryKey: productionOrderKeys.detail(orderId),
			exact: true,
		});
		for (const queryKey of [
			productionOrderKeys.materials(orderId),
			productionOrderKeys.lists(),
			issueKeys.all,
			lotKeys.all,
			stockKeys.all,
			scanKeys.all,
		])
			void queryClient.invalidateQueries({ queryKey });
	};
	return {
		weigh: useMutation({
			mutationFn: (input: WeighInput) => api.weigh(orderId, input),
			onSuccess: ({ data }) => apply(data.weighing),
		}),
		undo: useMutation({
			mutationFn: (lineId: string) => api.undoWeighing(orderId, lineId),
			onSuccess: ({ data }) => apply(data),
		}),
		close: useMutation({
			mutationFn: () => api.closeWeighing(orderId),
			onSuccess: ({ data }) => apply(data),
		}),
	};
}
