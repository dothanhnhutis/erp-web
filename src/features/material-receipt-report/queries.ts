import {
	keepPreviousData,
	queryOptions,
	useMutation,
	useQueryClient,
} from "@tanstack/react-query";
import globalServices from "#/api/global";

export const materialReceiptKeys = {
	all: ["material-receipt-report"] as const,
	months: () => [...materialReceiptKeys.all, "month"] as const,
	month: (month: string) => [...materialReceiptKeys.months(), month] as const,
	signers: () => [...materialReceiptKeys.all, "signers"] as const,
};

export const materialReceiptReportQueryOptions = (month: string) =>
	queryOptions({
		queryKey: materialReceiptKeys.month(month),
		queryFn: async () =>
			(await globalServices.materialReceiptReport.get(month)).data,
		placeholderData: keepPreviousData,
	});

export const reportSignersQueryOptions = queryOptions({
	queryKey: materialReceiptKeys.signers(),
	queryFn: async () =>
		(await globalServices.materialReceiptReport.signers()).data,
});

export function useUpdateSigners() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (names: string[]) =>
			globalServices.materialReceiptReport.updateSigners(names),
		onSuccess: ({ data }) => {
			queryClient.setQueryData(materialReceiptKeys.signers(), data);
			return queryClient.invalidateQueries({
				queryKey: materialReceiptKeys.months(),
			});
		},
	});
}
