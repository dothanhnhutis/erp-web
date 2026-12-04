import { useMutation, useQueryClient } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type { CreateStockAdjustmentInput } from "#/api/stock-adjustment-api";
import { lotKeys } from "#/features/lots/queries";
import { useStockDocMutations } from "#/features/stock-docs/hooks";
import { adjustmentKeys } from "./queries";

export function useCreateAdjustment() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (input: CreateStockAdjustmentInput) =>
			globalServices.stockAdjustment.create(input),
		onSuccess: ({ data }) => {
			queryClient.setQueryData(adjustmentKeys.detail(data.id), data);
			return queryClient.invalidateQueries({
				queryKey: adjustmentKeys.lists(),
			});
		},
	});
}

export function useAdjustmentMutations(id: string) {
	return useStockDocMutations(
		globalServices.stockAdjustment,
		adjustmentKeys,
		id,
		[lotKeys.all],
	);
}
