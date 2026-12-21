import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type { PlanListQuery } from "#/api/production-plan-api";

export const planKeys = {
	all: ["production-plans"] as const,
	lists: () => [...planKeys.all, "list"] as const,
	list: (query: PlanListQuery) => [...planKeys.lists(), query] as const,
	detail: (id: string) => [...planKeys.all, "detail", id] as const,
	requirements: (id: string) =>
		[...planKeys.detail(id), "requirements"] as const,
};

export const planListQueryOptions = (query: PlanListQuery) =>
	queryOptions({
		queryKey: planKeys.list(query),
		queryFn: async () => (await globalServices.productionPlan.list(query)).data,
		placeholderData: keepPreviousData,
	});

export const planDetailQueryOptions = (id: string) =>
	queryOptions({
		queryKey: planKeys.detail(id),
		queryFn: async () => (await globalServices.productionPlan.get(id)).data,
	});

export const planRequirementsQueryOptions = (id: string) =>
	queryOptions({
		queryKey: planKeys.requirements(id),
		queryFn: async () =>
			(await globalServices.productionPlan.requirements(id)).data,
	});
