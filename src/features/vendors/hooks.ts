import { useMutation, useQueryClient } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type { CreateVendorInput, UpdateVendorInput } from "#/api/vendor-api";
import { vendorKeys } from "./queries";

export function useCreateVendor() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (input: CreateVendorInput) =>
			globalServices.vendor.create(input),
		onSuccess: () =>
			queryClient.invalidateQueries({ queryKey: vendorKeys.lists() }),
	});
}

export function useUpdateVendor(id: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (input: UpdateVendorInput) =>
			globalServices.vendor.update(id, input),
		onSuccess: ({ data }) => {
			queryClient.setQueryData(vendorKeys.detail(id), data);
			return queryClient.invalidateQueries({ queryKey: vendorKeys.lists() });
		},
	});
}

export function useDeleteVendor() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (id: string) => globalServices.vendor.remove(id),
		onSuccess: (_, id) => {
			queryClient.removeQueries({ queryKey: vendorKeys.detail(id) });
			return queryClient.invalidateQueries({ queryKey: vendorKeys.lists() });
		},
	});
}

/** Thêm / bỏ hàng trong danh sách hàng NCC cung cấp */
export function useVendorItemMutations(vendorId: string) {
	const queryClient = useQueryClient();
	const invalidate = () =>
		Promise.all([
			queryClient.invalidateQueries({ queryKey: vendorKeys.items(vendorId) }),
			// Lọc NCC theo hàng (`item_id`) đổi kết quả
			queryClient.invalidateQueries({ queryKey: vendorKeys.lists() }),
		]);
	return {
		add: useMutation({
			mutationFn: (itemId: string) =>
				globalServices.vendor.addItem(vendorId, itemId),
			onSuccess: invalidate,
		}),
		remove: useMutation({
			mutationFn: (itemId: string) =>
				globalServices.vendor.removeItem(vendorId, itemId),
			onSuccess: invalidate,
		}),
	};
}
