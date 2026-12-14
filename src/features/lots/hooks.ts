import { useMutation, useQueryClient } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type {
	LotDetail,
	LotQcInput,
	ReevaluateLotInput,
	ReplacePackagesInput,
} from "#/api/lot-api";
import type { DateString } from "#/api/stock-types";
import { vendorLotKeys } from "#/features/vendor-lots/queries";
import { lotKeys } from "./queries";

/**
 * Thao tác trên một lô: QC, kiểm nghiệm lại / đánh giá lại, ngày kiểm lại, gắn lô NCC, NSX /
 * HSD và số lô thị trường (lô tự sản xuất), chia thùng.
 * Kết quả (chi tiết lô) ghi thẳng vào cache; danh sách lô / phiếu nhập làm mới lại.
 */
export function useLotMutations(id: string) {
	const queryClient = useQueryClient();
	const apply = (data: LotDetail) => {
		queryClient.setQueryData(lotKeys.detail(id), data);
		// Trạng thái QC hiện ở danh sách lô và dòng phiếu nhập
		void queryClient.invalidateQueries({ queryKey: ["goods-receipts"] });
		return queryClient.invalidateQueries({ queryKey: lotKeys.lists() });
	};
	const api = globalServices.lot;

	return {
		release: useMutation({
			mutationFn: (input: LotQcInput) => api.release(id, input),
			onSuccess: ({ data }) => apply(data),
		}),
		reject: useMutation({
			mutationFn: (notes: string) => api.reject(id, notes),
			onSuccess: ({ data }) => apply(data),
		}),
		hold: useMutation({
			mutationFn: (notes: string) => api.hold(id, notes),
			onSuccess: ({ data }) => apply(data),
		}),
		retest: useMutation({
			mutationFn: (notes: string | null) => api.retest(id, notes),
			onSuccess: ({ data }) => apply(data),
		}),
		reevaluate: useMutation({
			mutationFn: (input: ReevaluateLotInput) => api.reevaluate(id, input),
			onSuccess: async ({ data }) => {
				await apply(data);
				// Các lô áp chung (cùng lô NCC) cũng đổi trạng thái / HSD; cảnh báo hết hạn đổi theo
				void queryClient.invalidateQueries({
					queryKey: lotKeys.all,
					predicate: (q) => q.queryKey[2] !== id,
				});
				void queryClient.invalidateQueries({ queryKey: ["stock"] });
			},
		}),
		setRetestDate: useMutation({
			mutationFn: (date: DateString | null) => api.setRetestDate(id, date),
			onSuccess: ({ data }) => apply(data),
		}),
		setDates: useMutation({
			mutationFn: (input: {
				mfg_date: DateString;
				expiry_date: DateString | null;
			}) => api.setDates(id, input.mfg_date, input.expiry_date),
			onSuccess: ({ data }) => apply(data),
		}),
		setMarketLotCode: useMutation({
			mutationFn: (code: string | null) => api.setMarketLotCode(id, code),
			onSuccess: ({ data }) => {
				void queryClient.invalidateQueries({ queryKey: ["market-lots"] });
				return apply(data);
			},
		}),
		setVendorLot: useMutation({
			mutationFn: (vendorLotId: string | null) =>
				api.setVendorLot(id, vendorLotId),
			onSuccess: ({ data }) => {
				void queryClient.invalidateQueries({ queryKey: vendorLotKeys.all });
				return apply(data);
			},
		}),
		replacePackages: useMutation({
			mutationFn: (input: ReplacePackagesInput) =>
				api.replacePackages(id, input),
			onSuccess: ({ data }) => {
				queryClient.setQueryData(lotKeys.packages(id), data);
			},
		}),
	};
}
