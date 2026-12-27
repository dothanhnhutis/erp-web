import { queryOptions, useQuery } from "@tanstack/react-query";
import globalServices from "#/api/global";

export const operationModeKeys = {
	all: ["operation-mode"] as const,
	current: () => [...operationModeKeys.all, "current"] as const,
	overview: () => [...operationModeKeys.all, "overview"] as const,
};

export const operationModeQueryOptions = queryOptions({
	queryKey: operationModeKeys.current(),
	queryFn: async () => (await globalServices.operationMode.get()).data.mode,
	staleTime: 60_000,
});

export const operationModeOverviewQueryOptions = queryOptions({
	queryKey: operationModeKeys.overview(),
	queryFn: async () => (await globalServices.operationMode.overview()).data,
});

export function useOperationMode() {
	const { data: mode } = useQuery(operationModeQueryOptions);
	return { mode, isBasic: mode === "BASIC" };
}
