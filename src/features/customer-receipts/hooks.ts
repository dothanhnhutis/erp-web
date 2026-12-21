import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isStaleError } from "#/api/api";
import type {
	CreateCustomerReceiptInput,
	CustomerReceiptDetail,
	ReceiptAllocationInput,
	UpdateCustomerReceiptInput,
} from "#/api/customer-receipt-api";
import globalServices from "#/api/global";
import { ciKeys } from "#/features/customer-invoices/queries";
import { customerKeys } from "#/features/customers/queries";
import { receivableKeys } from "#/features/receivables/queries";
import { crKeys } from "./queries";

type Revised<T> = { revision: number; input: T };

function useApplyReceipt() {
	const queryClient = useQueryClient();
	return ({ data }: { data: CustomerReceiptDetail }) => {
		queryClient.setQueryData(crKeys.detail(data.id), data);
		for (const queryKey of [
			receivableKeys.all,
			ciKeys.all,
			customerKeys.detail(data.customer.id),
		])
			void queryClient.invalidateQueries({ queryKey });
		return queryClient.invalidateQueries({ queryKey: crKeys.lists() });
	};
}

export function useCreateReceipt() {
	const apply = useApplyReceipt();
	return useMutation({
		mutationFn: (input: CreateCustomerReceiptInput) =>
			globalServices.customerReceipt.create(input),
		onSuccess: apply,
	});
}

export function useReceiptMutations(id: string) {
	const queryClient = useQueryClient();
	const api = globalServices.customerReceipt;
	const onSuccess = useApplyReceipt();
	const onError = (error: unknown) =>
		isStaleError(error)
			? queryClient.invalidateQueries({ queryKey: crKeys.detail(id) })
			: undefined;

	return {
		update: useMutation({
			mutationFn: ({ revision, input }: Revised<UpdateCustomerReceiptInput>) =>
				api.update(id, revision, input),
			onSuccess,
			onError,
		}),
		replaceAllocations: useMutation({
			mutationFn: ({ revision, input }: Revised<ReceiptAllocationInput[]>) =>
				api.replaceAllocations(id, revision, input),
			onSuccess,
			onError,
		}),
		addAllocations: useMutation({
			mutationFn: ({ revision, input }: Revised<ReceiptAllocationInput[]>) =>
				api.addAllocations(id, revision, input),
			onSuccess,
			onError,
		}),
		submit: useMutation({
			mutationFn: (revision: number) => api.submit(id, revision),
			onSuccess,
			onError,
		}),
		approve: useMutation({
			mutationFn: (revision: number) => api.approve(id, revision),
			onSuccess,
			onError,
		}),
		reject: useMutation({
			mutationFn: (reason: string) => api.reject(id, reason),
			onSuccess,
		}),
		cancel: useMutation({
			mutationFn: (reason: string) => api.cancel(id, reason),
			onSuccess,
		}),
		remove: useMutation({
			mutationFn: () => api.remove(id),
			onSuccess: () => {
				queryClient.removeQueries({ queryKey: crKeys.detail(id) });
				void queryClient.invalidateQueries({ queryKey: ciKeys.all });
				return queryClient.invalidateQueries({ queryKey: crKeys.lists() });
			},
		}),
	};
}
