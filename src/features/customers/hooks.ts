import { useMutation, useQueryClient } from "@tanstack/react-query";
import type {
	CreateCustomerInput,
	Customer,
	CustomerAddressInput,
	CustomerRef,
	UpdateCustomerAddressInput,
	UpdateCustomerInput,
} from "#/api/customer-api";
import globalServices from "#/api/global";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import { getErrorMessage } from "#/lib/form-errors";
import { customerAddressesQueryOptions, customerKeys } from "./queries";
import { defaultShipInfo } from "./ship-info";

export function useCreateCustomer() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (input: CreateCustomerInput) =>
			globalServices.customer.create(input),
		onSuccess: () =>
			queryClient.invalidateQueries({ queryKey: customerKeys.lists() }),
	});
}

export function useUpdateCustomer(id: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (input: UpdateCustomerInput) =>
			globalServices.customer.update(id, input),
		onSuccess: ({ data }) => {
			queryClient.setQueryData(customerKeys.detail(id), data);
			return queryClient.invalidateQueries({ queryKey: customerKeys.lists() });
		},
	});
}

export function useDeleteCustomer() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (id: string) => globalServices.customer.remove(id),
		onSuccess: (_, id) => {
			queryClient.removeQueries({ queryKey: customerKeys.detail(id) });
			return queryClient.invalidateQueries({ queryKey: customerKeys.lists() });
		},
	});
}

export function useAddressMutations(customerId: string) {
	const queryClient = useQueryClient();
	const api = globalServices.customer;
	const onSuccess = () =>
		queryClient.invalidateQueries({
			queryKey: customerKeys.addresses(customerId),
		});
	return {
		add: useMutation({
			mutationFn: (input: CustomerAddressInput) =>
				api.addAddress(customerId, input),
			onSuccess,
		}),
		update: useMutation({
			mutationFn: ({
				addressId,
				input,
			}: {
				addressId: string;
				input: UpdateCustomerAddressInput;
			}) => api.updateAddress(customerId, addressId, input),
			onSuccess,
		}),
		remove: useMutation({
			mutationFn: (addressId: string) =>
				api.removeAddress(customerId, addressId),
			onSuccess,
		}),
	};
}

export function useLoadShipInfo() {
	const queryClient = useQueryClient();
	const canView = usePermission("CUSTOMER_VIEW");
	return async (customer: CustomerRef & Partial<Customer>) => {
		if (!canView) return defaultShipInfo(customer, []);
		try {
			return defaultShipInfo(
				customer,
				await queryClient.fetchQuery(
					customerAddressesQueryOptions(customer.id),
				),
			);
		} catch (error) {
			toast.add({
				type: "warning",
				title: "Chưa lấy được địa chỉ giao đã lưu của khách",
				description: getErrorMessage(error),
			});
			return defaultShipInfo(customer, []);
		}
	};
}
