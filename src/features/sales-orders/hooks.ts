import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isStaleError } from "#/api/api";
import globalServices from "#/api/global";
import type {
	CreateSalesOrderInput,
	SalesOrderDetail,
	SoLineInput,
	UpdateSalesOrderInput,
	UpdateSoLineInput,
} from "#/api/sales-order-api";
import { soKeys } from "./queries";

export function useCreateSo() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (input: CreateSalesOrderInput) =>
			globalServices.salesOrder.create(input),
		onSuccess: ({ data }) => {
			queryClient.setQueryData(soKeys.detail(data.id), data);
			return queryClient.invalidateQueries({ queryKey: soKeys.lists() });
		},
	});
}

export function useSoMutations(id: string) {
	const queryClient = useQueryClient();
	const api = globalServices.salesOrder;
	const apply = ({ data }: { data: SalesOrderDetail }) => {
		queryClient.setQueryData(soKeys.detail(id), data);
		void queryClient.invalidateQueries({ queryKey: soKeys.availability(id) });
		return queryClient.invalidateQueries({ queryKey: soKeys.lists() });
	};
	const reload = () =>
		queryClient.invalidateQueries({ queryKey: soKeys.detail(id) });
	const reloadIfStale = (error: unknown) =>
		isStaleError(error) ? reload() : undefined;

	return {
		update: useMutation({
			mutationFn: ({
				revision,
				input,
			}: {
				revision: number;
				input: UpdateSalesOrderInput;
			}) => api.update(id, revision, input),
			onSuccess: apply,
			onError: reloadIfStale,
		}),
		addLine: useMutation({
			mutationFn: (input: SoLineInput) => api.addLine(id, input),
			onSuccess: apply,
		}),
		updateLine: useMutation({
			mutationFn: ({
				lineId,
				input,
			}: {
				lineId: string;
				input: UpdateSoLineInput;
			}) => api.updateLine(id, lineId, input),
			onSuccess: apply,
		}),
		removeLine: useMutation({
			mutationFn: (lineId: string) => api.removeLine(id, lineId),
			onSuccess: () => {
				void queryClient.invalidateQueries({ queryKey: soKeys.lists() });
				return reload();
			},
		}),
		confirm: useMutation({
			mutationFn: (revision: number) => api.confirm(id, revision),
			onSuccess: apply,
			onError: reloadIfStale,
		}),
		cancel: useMutation({
			mutationFn: (reason: string) => api.cancel(id, reason),
			onSuccess: apply,
		}),
		close: useMutation({
			mutationFn: (reason: string) => api.close(id, reason),
			onSuccess: apply,
		}),
		reopen: useMutation({
			mutationFn: () => api.reopen(id),
			onSuccess: apply,
		}),
		remove: useMutation({
			mutationFn: () => api.remove(id),
			onSuccess: () => {
				queryClient.removeQueries({ queryKey: soKeys.detail(id) });
				return queryClient.invalidateQueries({ queryKey: soKeys.lists() });
			},
		}),
	};
}
