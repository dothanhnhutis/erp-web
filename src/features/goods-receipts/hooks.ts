import { useMutation, useQueryClient } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type {
	CreateGoodsReceiptInput,
	GoodsReceiptDetail,
} from "#/api/goods-receipt-api";
import { lotKeys } from "#/features/lots/queries";
import { poKeys } from "#/features/purchase-orders/queries";
import { useStockDocMutations } from "#/features/stock-docs/hooks";
import { vendorLotKeys } from "#/features/vendor-lots/queries";
import { grKeys } from "./queries";

export function useCreateGr() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (input: CreateGoodsReceiptInput) =>
			globalServices.goodsReceipt.create(input),
		onSuccess: ({ data }) => {
			queryClient.setQueryData(grKeys.detail(data.id), data);
			void queryClient.invalidateQueries({ queryKey: poKeys.all });
			return queryClient.invalidateQueries({ queryKey: grKeys.lists() });
		},
	});
}

/**
 * Thao tác trên một phiếu nhập. Ghi sổ / huỷ đổi tồn, lô và số đã nhận của PO;
 * dòng khai báo lô NCC mới tạo luôn lô NCC → làm mới các danh sách liên quan.
 */
export function useGrMutations(id: string) {
	const queryClient = useQueryClient();
	const doc = useStockDocMutations(globalServices.goodsReceipt, grKeys, id, [
		lotKeys.all,
		poKeys.all,
		vendorLotKeys.all,
	]);
	const apply = (data: GoodsReceiptDetail) => {
		queryClient.setQueryData(grKeys.detail(id), data);
		return queryClient.invalidateQueries({ queryKey: grKeys.lists() });
	};
	const api = globalServices.goodsReceipt;

	return {
		...doc,
		uploadInvoiceFile: useMutation({
			mutationFn: (file: File) => api.uploadInvoiceFile(id, file),
			onSuccess: ({ data }) => apply(data),
		}),
		removeInvoiceFile: useMutation({
			mutationFn: () => api.removeInvoiceFile(id),
			onSuccess: ({ data }) => apply(data),
		}),
	};
}
