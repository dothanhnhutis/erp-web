import { useMutation, useQueryClient } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type {
	CreateVendorInvoiceInput,
	VendorInvoiceDetail,
} from "#/api/vendor-invoice-api";
import { grKeys } from "#/features/goods-receipts/queries";
import { lotKeys } from "#/features/lots/queries";
import { useStockDocMutations } from "#/features/stock-docs/hooks";
import { costAdjKeys, viKeys } from "./queries";

export function useCreateVendorInvoice() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (input: CreateVendorInvoiceInput) =>
			globalServices.vendorInvoice.create(input),
		onSuccess: ({ data }) => {
			queryClient.setQueryData(viKeys.detail(data.id), data);
			return queryClient.invalidateQueries({ queryKey: viKeys.lists() });
		},
	});
}

/**
 * Thao tác trên một hoá đơn NCC. Gửi ghi sổ / duyệt / trả lại / huỷ đổi giá vốn lô và
 * lượng "chưa lập hoá đơn" của phiếu nhập → làm mới lô, điều chỉnh giá vốn, phiếu nhập.
 */
export function useVendorInvoiceMutations(id: string) {
	const queryClient = useQueryClient();
	const affects = [
		lotKeys.all,
		costAdjKeys.all,
		grKeys.all,
		viKeys.uninvoiced(),
	];
	const doc = useStockDocMutations(
		globalServices.vendorInvoice,
		viKeys,
		id,
		affects,
	);
	const api = globalServices.vendorInvoice;
	const apply = (data: VendorInvoiceDetail) => {
		queryClient.setQueryData(viKeys.detail(id), data);
		return queryClient.invalidateQueries({ queryKey: viKeys.lists() });
	};
	const applyCost = (data: VendorInvoiceDetail) => {
		for (const key of affects)
			void queryClient.invalidateQueries({ queryKey: key });
		return apply(data);
	};

	return {
		...doc,
		approve: useMutation({
			mutationFn: () => api.approve(id),
			onSuccess: ({ data }) => applyCost(data),
		}),
		reject: useMutation({
			mutationFn: (reason: string) => api.reject(id, reason),
			onSuccess: ({ data }) => applyCost(data),
		}),
		uploadInvoiceFile: useMutation({
			mutationFn: (file: File) => api.uploadInvoiceFile(id, file),
			onSuccess: ({ data }) => apply(data),
		}),
		removeInvoiceFile: useMutation({
			mutationFn: () => api.removeInvoiceFile(id),
			onSuccess: ({ data }) => apply(data),
		}),
		uploadXmlFile: useMutation({
			mutationFn: (file: File) => api.uploadXmlFile(id, file),
			onSuccess: ({ data }) => apply(data),
		}),
		removeXmlFile: useMutation({
			mutationFn: () => api.removeXmlFile(id),
			onSuccess: ({ data }) => apply(data),
		}),
	};
}
