import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isStaleError } from "#/api/api";
import type {
	CreateCustomerReturnInput,
	CustomerReturnDetail,
	DecideReturnLineInput,
	ReturnLineInput,
	UpdateCustomerReturnInput,
	UpdateReturnLineInput,
} from "#/api/customer-return-api";
import globalServices from "#/api/global";
import { lotKeys } from "#/features/lots/queries";
import { marketLotKeys } from "#/features/market-lots/queries";
import { soKeys } from "#/features/sales-orders/queries";
import { stockKeys } from "#/features/stock-reports/queries";
import { returnKeys } from "./queries";

export function useCreateReturn() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (input: CreateCustomerReturnInput) =>
			globalServices.customerReturn.create(input),
		onSuccess: ({ data }) => {
			queryClient.setQueryData(returnKeys.detail(data.id), data);
			return queryClient.invalidateQueries({ queryKey: returnKeys.lists() });
		},
	});
}

export function useReturnMutations(id: string) {
	const queryClient = useQueryClient();
	const api = globalServices.customerReturn;
	const refresh = (keys: (readonly unknown[])[]) => {
		for (const queryKey of keys)
			void queryClient.invalidateQueries({ queryKey });
	};
	const apply = ({ data }: { data: CustomerReturnDetail }) => {
		queryClient.setQueryData(returnKeys.detail(id), data);
		return queryClient.invalidateQueries({ queryKey: returnKeys.lists() });
	};
	const applyStock = (result: { data: CustomerReturnDetail }) => {
		refresh([
			stockKeys.all,
			lotKeys.all,
			marketLotKeys.all,
			soKeys.all,
			returnKeys.returnables(),
		]);
		return apply(result);
	};
	const reload = () =>
		queryClient.invalidateQueries({ queryKey: returnKeys.detail(id) });
	const reloadIfStale = (error: unknown) =>
		isStaleError(error) ? reload() : undefined;

	return {
		update: useMutation({
			mutationFn: ({
				revision,
				input,
			}: {
				revision: number;
				input: UpdateCustomerReturnInput;
			}) => api.update(id, revision, input),
			onSuccess: apply,
			onError: reloadIfStale,
		}),
		addLine: useMutation({
			mutationFn: (input: ReturnLineInput) => api.addLine(id, input),
			onSuccess: apply,
		}),
		updateLine: useMutation({
			mutationFn: ({
				lineId,
				input,
			}: {
				lineId: string;
				input: UpdateReturnLineInput;
			}) => api.updateLine(id, lineId, input),
			onSuccess: apply,
		}),
		removeLine: useMutation({
			mutationFn: (lineId: string) => api.removeLine(id, lineId),
			onSuccess: () => {
				refresh([returnKeys.lists()]);
				return reload();
			},
		}),
		post: useMutation({
			mutationFn: (revision: number) => api.post(id, revision),
			onSuccess: applyStock,
			onError: reloadIfStale,
		}),
		cancel: useMutation({
			mutationFn: (reason: string) => api.cancel(id, reason),
			onSuccess: applyStock,
		}),
		decide: useMutation({
			mutationFn: ({
				lineId,
				input,
			}: {
				lineId: string;
				input: DecideReturnLineInput;
			}) => api.decideLine(id, lineId, input),
			onSuccess: applyStock,
			onError: reload,
		}),
		remove: useMutation({
			mutationFn: () => api.remove(id),
			onSuccess: () => {
				queryClient.removeQueries({ queryKey: returnKeys.detail(id) });
				return queryClient.invalidateQueries({ queryKey: returnKeys.lists() });
			},
		}),
	};
}
