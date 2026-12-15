import { useMutation, useQueryClient } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type {
	InventoryPeriodDetail,
	PeriodMonth,
} from "#/api/inventory-period-api";
import { periodKeys } from "./queries";

export function usePeriodMutations(period: PeriodMonth) {
	const queryClient = useQueryClient();
	const apply = (detail: InventoryPeriodDetail) => {
		queryClient.setQueryData(periodKeys.detail(period), detail);
		return queryClient.invalidateQueries({
			queryKey: periodKeys.all,
			predicate: (q) => q.queryKey[2] !== period,
		});
	};
	return {
		close: useMutation({
			mutationFn: () => globalServices.inventoryPeriod.close(period),
			onSuccess: ({ data }) => apply(data),
		}),
		reopen: useMutation({
			mutationFn: (reason: string) =>
				globalServices.inventoryPeriod.reopen(period, reason),
			onSuccess: ({ data }) => apply(data),
		}),
	};
}
