import { useMutation, useQueryClient } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type {
	CreatePurchaseOrderInput,
	PoLineInput,
	PurchaseOrderDetail,
	UpdatePoLineInput,
	UpdatePurchaseOrderInput,
} from "#/api/purchase-order-api";
import { poKeys } from "./queries";
import { reorderLines } from "./reorder";

export function useCreatePo() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (input: CreatePurchaseOrderInput) =>
			globalServices.purchaseOrder.create(input),
		onSuccess: ({ data }) => {
			queryClient.setQueryData(poKeys.detail(data.id), data);
			return queryClient.invalidateQueries({ queryKey: poKeys.lists() });
		},
	});
}

export function usePoMutations(id: string) {
	const queryClient = useQueryClient();
	const apply = (detail?: PurchaseOrderDetail) => {
		if (detail) queryClient.setQueryData(poKeys.detail(id), detail);
		else queryClient.invalidateQueries({ queryKey: poKeys.detail(id) });
		return queryClient.invalidateQueries({ queryKey: poKeys.lists() });
	};
	const po = globalServices.purchaseOrder;

	return {
		refresh: () =>
			queryClient.invalidateQueries({ queryKey: poKeys.detail(id) }),
		update: useMutation({
			mutationFn: (input: UpdatePurchaseOrderInput) => po.update(id, input),
			onSuccess: ({ data }) => apply(data),
		}),
		addLine: useMutation({
			mutationFn: (input: PoLineInput) => po.addLine(id, input),
			onSuccess: ({ data }) => apply(data),
		}),
		updateLine: useMutation({
			mutationFn: ({
				lineId,
				input,
			}: {
				lineId: string;
				input: UpdatePoLineInput;
			}) => po.updateLine(id, lineId, input),
			onSuccess: ({ data }) => apply(data),
		}),
		removeLine: useMutation({
			mutationFn: (lineId: string) => po.removeLine(id, lineId),
			onSuccess: () => apply(),
		}),
		reorder: useMutation({
			mutationFn: (lineIds: string[]) => po.reorderLines(id, lineIds),
			onMutate: async (lineIds) => {
				await queryClient.cancelQueries({ queryKey: poKeys.detail(id) });
				const before = queryClient.getQueryData<PurchaseOrderDetail>(
					poKeys.detail(id),
				);
				if (before)
					queryClient.setQueryData(
						poKeys.detail(id),
						reorderLines(before, lineIds),
					);
				return before;
			},
			onSuccess: ({ data }) => apply(data),
			onError: (_error, _lineIds, before) => {
				if (before) queryClient.setQueryData(poKeys.detail(id), before);
				return queryClient.invalidateQueries({ queryKey: poKeys.detail(id) });
			},
		}),
		confirm: useMutation({
			mutationFn: () => po.confirm(id),
			onSuccess: ({ data }) => apply(data),
		}),
		cancel: useMutation({
			mutationFn: (reason: string) => po.cancel(id, reason),
			onSuccess: ({ data }) => apply(data),
		}),
		close: useMutation({
			mutationFn: (reason: string) => po.close(id, reason),
			onSuccess: ({ data }) => apply(data),
		}),
		reopen: useMutation({
			mutationFn: () => po.reopen(id),
			onSuccess: ({ data }) => apply(data),
		}),
		remove: useMutation({
			mutationFn: () => po.remove(id),
			onSuccess: () => {
				queryClient.removeQueries({ queryKey: poKeys.detail(id) });
				return queryClient.invalidateQueries({ queryKey: poKeys.lists() });
			},
		}),
	};
}
