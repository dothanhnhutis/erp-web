import { useMutation, useQueryClient } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type {
	PlanInput,
	PlanPurchaseLineInput,
	ProductionPlanDetail,
} from "#/api/production-plan-api";
import { poKeys } from "#/features/purchase-orders/queries";
import { planKeys } from "./queries";

export function useCreatePlan() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (input: PlanInput) =>
			globalServices.productionPlan.create(input),
		onSuccess: ({ data }) => {
			queryClient.setQueryData(planKeys.detail(data.id), data);
			return queryClient.invalidateQueries({ queryKey: planKeys.lists() });
		},
	});
}

export function usePlanMutations(id: string) {
	const queryClient = useQueryClient();
	const api = globalServices.productionPlan;
	const apply = (detail: ProductionPlanDetail) => {
		queryClient.setQueryData(planKeys.detail(id), detail);
		void queryClient.invalidateQueries({ queryKey: planKeys.requirements(id) });
		return queryClient.invalidateQueries({ queryKey: planKeys.lists() });
	};
	return {
		update: useMutation({
			mutationFn: (input: PlanInput) => api.update(id, input),
			onSuccess: ({ data }) => apply(data),
		}),
		remove: useMutation({
			mutationFn: () => api.remove(id),
			onSuccess: () => {
				queryClient.removeQueries({ queryKey: planKeys.detail(id) });
				return queryClient.invalidateQueries({ queryKey: planKeys.lists() });
			},
		}),
		confirm: useMutation({
			mutationFn: (revision: number) => api.confirm(id, revision),
			onSuccess: ({ data }) => apply(data),
		}),
		cancel: useMutation({
			mutationFn: () => api.cancel(id),
			onSuccess: ({ data }) => apply(data),
		}),
		purchase: useMutation({
			mutationFn: (lines: PlanPurchaseLineInput[]) =>
				api.createPurchaseOrders(id, lines),
			onSuccess: () => {
				void queryClient.invalidateQueries({ queryKey: poKeys.all });
				return queryClient.invalidateQueries({ queryKey: planKeys.detail(id) });
			},
		}),
	};
}
