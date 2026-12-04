import { useMutation, useQueryClient } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type {
	InventoryPeriodDetail,
	PeriodMonth,
} from "#/api/inventory-period-api";
import { periodKeys } from "./queries";

/** Khoá / mở lại một kỳ: ghi chi tiết trả về vào cache, làm mới danh sách và các kỳ khác */
export function usePeriodMutations(period: PeriodMonth) {
	const queryClient = useQueryClient();
	const apply = (detail: InventoryPeriodDetail) => {
		queryClient.setQueryData(periodKeys.detail(period), detail);
		// Kỳ khác cũng đổi `can_close` / `can_reopen`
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
