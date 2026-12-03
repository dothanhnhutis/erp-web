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

/**
 * Mọi thao tác trên một phiếu. Thao tác trả về chi tiết phiếu → ghi thẳng vào cache
 * (tổng tiền, trạng thái do BE tính); xoá dòng (204) → tải lại chi tiết.
 */
export function usePoMutations(id: string) {
	const queryClient = useQueryClient();
	const apply = (detail?: PurchaseOrderDetail) => {
		if (detail) queryClient.setQueryData(poKeys.detail(id), detail);
		else queryClient.invalidateQueries({ queryKey: poKeys.detail(id) });
		return queryClient.invalidateQueries({ queryKey: poKeys.lists() });
	};
	const po = globalServices.purchaseOrder;

	return {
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
		confirm: useMutation({
			mutationFn: () => po.confirm(id),
			onSuccess: ({ data }) => apply(data),
		}),
		cancel: useMutation({
			mutationFn: (reason: string) => po.cancel(id, reason),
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
