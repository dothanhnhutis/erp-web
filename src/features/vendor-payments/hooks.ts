import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isStaleError } from "#/api/api";
import globalServices from "#/api/global";
import type {
	AllocationInput,
	CreateVendorPaymentInput,
	UpdateVendorPaymentInput,
	VendorPaymentDetail,
} from "#/api/vendor-payment-api";
import { viKeys } from "#/features/vendor-invoices/queries";
import { payableKeys, vpKeys } from "./queries";

type Revised<T> = { revision: number; input: T };

function useApplyPayment() {
	const queryClient = useQueryClient();
	return ({ data }: { data: VendorPaymentDetail }) => {
		queryClient.setQueryData(vpKeys.detail(data.id), data);
		for (const queryKey of [
			[...vpKeys.all, "invoice"],
			payableKeys.all,
			viKeys.all,
		])
			void queryClient.invalidateQueries({ queryKey });
		return queryClient.invalidateQueries({ queryKey: vpKeys.lists() });
	};
}

export function useCreatePayment() {
	const apply = useApplyPayment();
	return useMutation({
		mutationFn: (input: CreateVendorPaymentInput) =>
			globalServices.vendorPayment.create(input),
		onSuccess: apply,
	});
}

export function usePaymentMutations(id: string) {
	const queryClient = useQueryClient();
	const api = globalServices.vendorPayment;
	const onSuccess = useApplyPayment();
	const onError = (error: unknown) =>
		isStaleError(error)
			? queryClient.invalidateQueries({ queryKey: vpKeys.detail(id) })
			: undefined;

	return {
		update: useMutation({
			mutationFn: ({ revision, input }: Revised<UpdateVendorPaymentInput>) =>
				api.update(id, revision, input),
			onSuccess,
			onError,
		}),
		replaceAllocations: useMutation({
			mutationFn: ({ revision, input }: Revised<AllocationInput[]>) =>
				api.replaceAllocations(id, revision, input),
			onSuccess,
			onError,
		}),
		addAllocations: useMutation({
			mutationFn: ({ revision, input }: Revised<AllocationInput[]>) =>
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
				queryClient.removeQueries({ queryKey: vpKeys.detail(id) });
				void queryClient.invalidateQueries({
					queryKey: [...vpKeys.all, "invoice"],
				});
				return queryClient.invalidateQueries({ queryKey: vpKeys.lists() });
			},
		}),
	};
}
