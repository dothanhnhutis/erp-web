import { useMutation, useQueryClient } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type {
	LotDetail,
	LotQcInput,
	RecordLotTestInput,
	ReevaluateLotInput,
	ReplacePackagesInput,
} from "#/api/lot-api";
import type { DateString } from "#/api/stock-types";
import { vendorLotKeys } from "#/features/vendor-lots/queries";
import { lotKeys } from "./queries";

export function useLotMutations(id: string) {
	const queryClient = useQueryClient();
	const apply = (data: LotDetail) => {
		queryClient.setQueryData(lotKeys.detail(id), data);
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
				void queryClient.invalidateQueries({
					queryKey: lotKeys.all,
					predicate: (q) => q.queryKey[2] !== id,
				});
				void queryClient.invalidateQueries({ queryKey: ["stock"] });
			},
		}),
		recordTest: useMutation({
			mutationFn: (input: RecordLotTestInput) => api.recordTest(id, input),
			onSuccess: async ({ data }) => {
				await apply(data);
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
