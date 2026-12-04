import { useMutation, useQueryClient } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type {
	CreateVendorLotInput,
	UpdateVendorLotInput,
	VendorLot,
} from "#/api/vendor-lot-api";
import { vendorLotKeys } from "./queries";

/** Lô nội bộ hiển thị HSD / COA theo lô NCC → làm mới cả danh sách lô */
const LOT_KEY = ["lots"] as const;

export function useCreateVendorLot() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (input: CreateVendorLotInput) =>
			globalServices.vendorLot.create(input),
		onSuccess: ({ data }) => {
			queryClient.setQueryData(vendorLotKeys.detail(data.id), data);
			return queryClient.invalidateQueries({
				queryKey: vendorLotKeys.lists(),
			});
		},
	});
}

/** Sửa / COA / xoá của một lô NCC: kết quả ghi thẳng vào cache chi tiết */
export function useVendorLotMutations(id: string) {
	const queryClient = useQueryClient();
	const apply = (data: VendorLot) => {
		queryClient.setQueryData(vendorLotKeys.detail(id), data);
		void queryClient.invalidateQueries({ queryKey: LOT_KEY });
		return queryClient.invalidateQueries({ queryKey: vendorLotKeys.lists() });
	};
	const api = globalServices.vendorLot;

	return {
		update: useMutation({
			mutationFn: (input: UpdateVendorLotInput) => api.update(id, input),
			onSuccess: ({ data }) => apply(data),
		}),
		uploadCoa: useMutation({
			mutationFn: (file: File) => api.uploadCoa(id, file),
			onSuccess: ({ data }) => apply(data),
		}),
		deleteCoa: useMutation({
			mutationFn: () => api.deleteCoa(id),
			onSuccess: ({ data }) => apply(data),
		}),
		remove: useMutation({
			mutationFn: () => api.remove(id),
			onSuccess: () => {
				queryClient.removeQueries({ queryKey: vendorLotKeys.detail(id) });
				return queryClient.invalidateQueries({
					queryKey: vendorLotKeys.lists(),
				});
			},
		}),
	};
}
