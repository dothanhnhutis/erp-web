import { useMutation, useQueryClient } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type {
	CreateStockIssueInput,
	IssueLineInput,
	WeighLineInput,
} from "#/api/stock-issue-api";
import { lotKeys } from "#/features/lots/queries";
import { productionOrderKeys } from "#/features/production-orders/queries";
import { soKeys } from "#/features/sales-orders/queries";
import { useStockDocMutations } from "#/features/stock-docs/hooks";
import { issueKeys } from "./queries";

export function useCreateIssue() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (input: CreateStockIssueInput) =>
			globalServices.stockIssue.create(input),
		onSuccess: ({ data }) => {
			queryClient.setQueryData(issueKeys.detail(data.id), data);
			if (data.sales_order)
				void queryClient.invalidateQueries({
					queryKey: soKeys.detail(data.sales_order.id),
				});
			return queryClient.invalidateQueries({ queryKey: issueKeys.lists() });
		},
	});
}

export function useIssueMutations(id: string) {
	const queryClient = useQueryClient();
	const base = useStockDocMutations(globalServices.stockIssue, issueKeys, id, [
		lotKeys.all,
		productionOrderKeys.all,
		soKeys.all,
	]);
	const verifyLine = useMutation({
		mutationFn: (lineId: string) =>
			globalServices.stockIssue.verifyLine(id, lineId),
		onSuccess: ({ data }) => {
			queryClient.setQueryData(issueKeys.detail(id), data);
		},
	});
	const weighLine = useMutation({
		mutationFn: ({ lineId, ...input }: WeighLineInput & { lineId: string }) =>
			globalServices.stockIssue.weighLine(id, lineId, input),
		onSuccess: ({ data }) => {
			queryClient.setQueryData(issueKeys.detail(id), data);
			if (data.production_order)
				void queryClient.invalidateQueries({
					queryKey: productionOrderKeys.detail(data.production_order.id),
				});
		},
	});
	const allowExpiredLine = useMutation({
		mutationFn: (input: { lineId: string; reason: string }) =>
			globalServices.stockIssue.allowExpiredLine(
				id,
				input.lineId,
				input.reason,
			),
		onSuccess: ({ data }) => {
			queryClient.setQueryData(issueKeys.detail(id), data);
		},
	});
	const allowSubstituteLine = useMutation({
		mutationFn: (lineId: string) =>
			globalServices.stockIssue.allowSubstituteLine(id, lineId),
		onSuccess: ({ data }) => {
			queryClient.setQueryData(issueKeys.detail(id), data);
		},
	});
	const addLines = useMutation({
		mutationFn: (lines: IssueLineInput[]) =>
			globalServices.stockIssue.addLines(id, lines),
		onSuccess: ({ data }) => {
			queryClient.setQueryData(issueKeys.detail(id), data);
			return queryClient.invalidateQueries({ queryKey: issueKeys.lists() });
		},
	});
	const sortLines = useMutation({
		mutationFn: (lineIds: string[]) =>
			globalServices.stockIssue.reorderLines(id, lineIds),
		onSuccess: ({ data }) => {
			queryClient.setQueryData(issueKeys.detail(id), data);
		},
	});
	return {
		...base,
		verifyLine,
		weighLine,
		allowExpiredLine,
		allowSubstituteLine,
		addLines,
		sortLines,
	};
}
