import { useMutation, useQueryClient } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type { CreateStockIssueInput } from "#/api/stock-issue-api";
import { lotKeys } from "#/features/lots/queries";
import { productionOrderKeys } from "#/features/production-orders/queries";
import { useStockDocMutations } from "#/features/stock-docs/hooks";
import { issueKeys } from "./queries";

export function useCreateIssue() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (input: CreateStockIssueInput) =>
			globalServices.stockIssue.create(input),
		onSuccess: ({ data }) => {
			queryClient.setQueryData(issueKeys.detail(data.id), data);
			return queryClient.invalidateQueries({ queryKey: issueKeys.lists() });
		},
	});
}

/** Ghi sổ / huỷ trừ tồn lô, đổi lượng đã xuất của lệnh sản xuất */
export function useIssueMutations(id: string) {
	const queryClient = useQueryClient();
	const base = useStockDocMutations(globalServices.stockIssue, issueKeys, id, [
		lotKeys.all,
		productionOrderKeys.all,
	]);
	const verifyLine = useMutation({
		mutationFn: (lineId: string) =>
			globalServices.stockIssue.verifyLine(id, lineId),
		onSuccess: ({ data }) => {
			queryClient.setQueryData(issueKeys.detail(id), data);
		},
	});
	return { ...base, verifyLine };
}
