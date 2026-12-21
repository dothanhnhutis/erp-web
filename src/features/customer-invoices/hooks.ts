import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isStaleError } from "#/api/api";
import type {
	CreateCustomerInvoiceInput,
	CustomerInvoiceDetail,
	CustomerInvoiceLineInput,
	SettlementInput,
	UpdateCustomerInvoiceInput,
	UpdateCustomerInvoiceLineInput,
} from "#/api/customer-invoice-api";
import globalServices from "#/api/global";
import { crKeys } from "#/features/customer-receipts/queries";
import { customerKeys } from "#/features/customers/queries";
import { receivableKeys } from "#/features/receivables/queries";
import { ciKeys } from "./queries";

type Revised<T> = { revision: number; input: T };

export function useCreateCustomerInvoice() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (input: CreateCustomerInvoiceInput) =>
			globalServices.customerInvoice.create(input),
		onSuccess: ({ data }) => {
			queryClient.setQueryData(ciKeys.detail(data.id), data);
			void queryClient.invalidateQueries({ queryKey: ciKeys.invoiceable() });
			void queryClient.invalidateQueries({
				queryKey: [...ciKeys.all, "creditable"],
			});
			return queryClient.invalidateQueries({ queryKey: ciKeys.lists() });
		},
	});
}

export function useCustomerInvoiceMutations(id: string) {
	const queryClient = useQueryClient();
	const api = globalServices.customerInvoice;
	const apply = (data?: CustomerInvoiceDetail) => {
		if (data) queryClient.setQueryData(ciKeys.detail(id), data);
		else void queryClient.invalidateQueries({ queryKey: ciKeys.detail(id) });
		void queryClient.invalidateQueries({ queryKey: ciKeys.invoiceable() });
		void queryClient.invalidateQueries({
			queryKey: [...ciKeys.all, "creditable"],
		});
		return queryClient.invalidateQueries({ queryKey: ciKeys.lists() });
	};
	const applyDebt = (data: CustomerInvoiceDetail) => {
		for (const queryKey of [
			receivableKeys.all,
			crKeys.all,
			customerKeys.detail(data.customer.id),
			ciKeys.all,
		])
			void queryClient.invalidateQueries({ queryKey });
		return apply(data);
	};
	const onError = (error: unknown) =>
		isStaleError(error)
			? queryClient.invalidateQueries({ queryKey: ciKeys.detail(id) })
			: undefined;

	return {
		update: useMutation({
			mutationFn: ({ revision, input }: Revised<UpdateCustomerInvoiceInput>) =>
				api.update(id, revision, input),
			onSuccess: ({ data }) => apply(data),
			onError,
		}),
		addLine: useMutation({
			mutationFn: (input: CustomerInvoiceLineInput) => api.addLine(id, input),
			onSuccess: ({ data }) => apply(data),
		}),
		updateLine: useMutation({
			mutationFn: ({
				lineId,
				input,
			}: {
				lineId: string;
				input: UpdateCustomerInvoiceLineInput;
			}) => api.updateLine(id, lineId, input),
			onSuccess: ({ data }) => apply(data),
		}),
		removeLine: useMutation({
			mutationFn: (lineId: string) => api.removeLine(id, lineId),
			onSuccess: () => apply(),
		}),
		post: useMutation({
			mutationFn: (revision: number) => api.post(id, revision),
			onSuccess: ({ data }) => applyDebt(data),
			onError,
		}),
		cancel: useMutation({
			mutationFn: (reason: string) => api.cancel(id, reason),
			onSuccess: ({ data }) => applyDebt(data),
		}),
		settle: useMutation({
			mutationFn: ({ revision, input }: Revised<SettlementInput[]>) =>
				api.settle(id, revision, input),
			onSuccess: ({ data }) => applyDebt(data),
			onError,
		}),
		remove: useMutation({
			mutationFn: () => api.remove(id),
			onSuccess: () => {
				queryClient.removeQueries({ queryKey: ciKeys.detail(id) });
				void queryClient.invalidateQueries({ queryKey: ciKeys.invoiceable() });
				return queryClient.invalidateQueries({ queryKey: ciKeys.lists() });
			},
		}),
	};
}
