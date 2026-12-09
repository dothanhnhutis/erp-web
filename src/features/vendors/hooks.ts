import { useMutation, useQueryClient } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type {
	CreateVendorInput,
	PutVendorItemInput,
	UpdateVendorInput,
} from "#/api/vendor-api";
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

/** Thêm / sửa mã-tên của NCC / bỏ hàng trong danh sách hàng NCC cung cấp */
export function useVendorItemMutations(vendorId: string) {
	const queryClient = useQueryClient();
	const invalidate = () =>
		Promise.all([
			queryClient.invalidateQueries({ queryKey: vendorKeys.items(vendorId) }),
			// Lọc NCC theo hàng (`item_id`) đổi kết quả
			queryClient.invalidateQueries({ queryKey: vendorKeys.lists() }),
		]);
	return {
		put: useMutation({
			mutationFn: ({
				itemId,
				input,
			}: {
				itemId: string;
				input: PutVendorItemInput;
			}) => globalServices.vendor.putItem(vendorId, itemId, input),
			onSuccess: invalidate,
		}),
		remove: useMutation({
			mutationFn: (itemId: string) =>
				globalServices.vendor.removeItem(vendorId, itemId),
			onSuccess: invalidate,
		}),
	};
}
