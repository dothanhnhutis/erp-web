import { queryOptions } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type { PeriodMonth } from "#/api/inventory-period-api";

export const periodKeys = {
	all: ["inventory-periods"] as const,
	list: () => [...periodKeys.all, "list"] as const,
	detail: (period: PeriodMonth) =>
		[...periodKeys.all, "detail", period] as const,
};

export const periodListQueryOptions = queryOptions({
	queryKey: periodKeys.list(),
	queryFn: async () => (await globalServices.inventoryPeriod.list()).data,
});

export const periodDetailQueryOptions = (period: PeriodMonth) =>
	queryOptions({
		queryKey: periodKeys.detail(period),
		queryFn: async () =>
			(await globalServices.inventoryPeriod.get(period)).data,
	});
