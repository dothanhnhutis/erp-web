import { useMutation, useQueryClient } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type {
	AbortOrderInput,
	CompleteOrderInput,
	CreateProductionOrderInput,
	CreateReturnInput,
	ProductionOrderDetail,
	ReservationInput,
	UpdateProductionOrderInput,
} from "#/api/production-order-api";
import { lotKeys } from "#/features/lots/queries";
import { issueKeys } from "#/features/stock-issues/queries";
import { stockKeys } from "#/features/stock-reports/queries";
import { productionOrderKeys } from "./queries";

export function useCreateOrder() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (input: CreateProductionOrderInput) =>
			globalServices.productionOrder.create(input),
		onSuccess: ({ data }) => {
			queryClient.setQueryData(productionOrderKeys.detail(data.id), data);
			return queryClient.invalidateQueries({
				queryKey: productionOrderKeys.lists(),
			});
		},
	});
}

export function useOrderMutations(id: string) {
	const queryClient = useQueryClient();
	const api = globalServices.productionOrder;
	const apply = (detail: ProductionOrderDetail) => {
		const { shortages: _, ...order } = detail as ProductionOrderDetail & {
			shortages?: unknown;
		};
		queryClient.setQueryData(productionOrderKeys.detail(id), order);
		return queryClient.invalidateQueries({
			queryKey: productionOrderKeys.lists(),
		});
	};
	const applyStock = (detail: ProductionOrderDetail) => {
		for (const queryKey of [
			lotKeys.all,
			stockKeys.all,
			issueKeys.all,
			productionOrderKeys.materials(id),
			productionOrderKeys.dossier(id),
			productionOrderKeys.weighing(id),
		])
			void queryClient.invalidateQueries({ queryKey });
		return apply(detail);
	};

	return {
		update: useMutation({
			mutationFn: (input: UpdateProductionOrderInput) => api.update(id, input),
			onSuccess: ({ data }) => apply(data),
		}),
		remove: useMutation({
			mutationFn: () => api.remove(id),
			onSuccess: () => {
				queryClient.removeQueries({ queryKey: productionOrderKeys.detail(id) });
				return queryClient.invalidateQueries({
					queryKey: productionOrderKeys.lists(),
				});
			},
		}),
		release: useMutation({
			mutationFn: (reservations: ReservationInput[]) =>
				api.release(id, reservations),
			onSuccess: ({ data }) => applyStock(data),
		}),
		reserve: useMutation({
			mutationFn: (reservations: ReservationInput[]) =>
				api.reserve(id, reservations),
			onSuccess: ({ data }) => applyStock(data),
		}),
		unreserve: useMutation({
			mutationFn: (reservationId: string) => api.unreserve(id, reservationId),
			onSuccess: ({ data }) => applyStock(data),
		}),
		createReturn: useMutation({
			mutationFn: (input: CreateReturnInput) => api.createReturn(id, input),
			onSuccess: ({ data }) => applyStock(data),
		}),
		cancelReturn: useMutation({
			mutationFn: ({
				returnId,
				reason,
			}: {
				returnId: string;
				reason: string;
			}) => api.cancelReturn(id, returnId, reason),
			onSuccess: ({ data }) => applyStock(data),
		}),
		complete: useMutation({
			mutationFn: (input: CompleteOrderInput) => api.complete(id, input),
			onSuccess: ({ data }) => applyStock(data),
		}),
		abort: useMutation({
			mutationFn: (input: AbortOrderInput) => api.abort(id, input),
			onSuccess: ({ data }) => applyStock(data),
		}),
		cancel: useMutation({
			mutationFn: (reason: string) => api.cancel(id, reason),
			onSuccess: ({ data }) => applyStock(data),
		}),
	};
}
