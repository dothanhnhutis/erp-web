import {
	type QueryKey,
	useMutation,
	useQueryClient,
} from "@tanstack/react-query";
import globalServices from "#/api/global";
import type {
	BatchRecordNotes,
	ItemSpecContent,
	QualityDoc,
	StepPlanInput,
	StepResultInput,
	TestReportContent,
} from "#/api/quality-api";
import { bomKeys } from "#/features/boms/queries";
import { lotKeys } from "#/features/lots/queries";
import { useDocMutation, useDocRemoval } from "./doc-hooks";
import {
	batchRecordKeys,
	bomStepKeys,
	qualityFileKeys,
	reportKeys,
	specKeys,
} from "./queries";

export function useAttachQualityFile(
	doc: QualityDoc,
	id: string,
	refreshes?: QueryKey,
) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({ file, notes }: { file: File; notes: string | null }) =>
			globalServices.qualityFile.attach(doc, id, file, notes),
		onSuccess: ({ data }) => {
			queryClient.setQueryData(qualityFileKeys.doc(doc, id), data);
			return refreshes
				? queryClient.invalidateQueries({ queryKey: refreshes })
				: undefined;
		},
	});
}

export function useCreateSpec() {
	return useDocMutation(
		specKeys,
		({ itemId, input }: { itemId: string; input: ItemSpecContent }) =>
			globalServices.itemSpec.create(itemId, input),
	);
}

export function useSpecMutations(id: string) {
	const api = globalServices.itemSpec;
	return {
		update: useDocMutation(
			specKeys,
			({ revision, input }: { revision: number; input: ItemSpecContent }) =>
				api.update(id, revision, input),
		),
		copy: useDocMutation(specKeys, () => api.copy(id)),
		submit: useDocMutation(specKeys, () => api.submit(id)),
		approve: useDocMutation(specKeys, (revision: number) =>
			api.approve(id, revision),
		),
		reject: useDocMutation(specKeys, (reason: string) =>
			api.reject(id, reason),
		),
		obsolete: useDocMutation(specKeys, (reason: string) =>
			api.obsolete(id, reason),
		),
		remove: useDocRemoval(specKeys, id, () => api.remove(id)),
	};
}

export function useCreateReport() {
	return useDocMutation(reportKeys, (lotId: string) =>
		globalServices.testReport.create(lotId),
	);
}

export function useReportMutations(id: string) {
	const api = globalServices.testReport;
	return {
		update: useDocMutation(
			reportKeys,
			({ revision, input }: { revision: number; input: TestReportContent }) =>
				api.update(id, revision, input),
		),
		submit: useDocMutation(reportKeys, () => api.submit(id)),
		approve: useDocMutation(
			reportKeys,
			(revision: number) => api.approve(id, revision),
			[lotKeys.all, ["stock"]],
		),
		reject: useDocMutation(reportKeys, (reason: string) =>
			api.reject(id, reason),
		),
		cancel: useDocMutation(
			reportKeys,
			(reason: string) => api.cancel(id, reason),
			[lotKeys.all],
		),
	};
}

export function useReplaceBomSteps(bomId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({
			revision,
			steps,
		}: {
			revision: number;
			steps: StepPlanInput[];
		}) => globalServices.bom.replaceSteps(bomId, revision, steps),
		onSuccess: ({ data }) => {
			queryClient.setQueryData(bomStepKeys.bom(bomId), data);
			return queryClient.invalidateQueries({
				queryKey: bomKeys.detail(bomId),
			});
		},
	});
}

export function useCreateBatchRecord() {
	return useDocMutation(batchRecordKeys, (orderId: string) =>
		globalServices.batchRecord.create(orderId),
	);
}

export function useBatchRecordMutations(id: string) {
	const api = globalServices.batchRecord;
	return {
		update: useDocMutation(
			batchRecordKeys,
			({ revision, input }: { revision: number; input: BatchRecordNotes }) =>
				api.update(id, revision, input),
		),
		addStep: useDocMutation(batchRecordKeys, (step: StepPlanInput) =>
			api.addStep(id, step),
		),
		removeStep: useDocMutation(batchRecordKeys, (stepId: string) =>
			api.removeStep(id, stepId),
		),
		recordStep: useDocMutation(
			batchRecordKeys,
			({ stepId, input }: { stepId: string; input: StepResultInput }) =>
				api.recordStep(id, stepId, input),
		),
		checkStep: useDocMutation(
			batchRecordKeys,
			({ stepId, doneAt }: { stepId: string; doneAt: string }) =>
				api.checkStep(id, stepId, doneAt),
		),
		submit: useDocMutation(batchRecordKeys, () => api.submit(id)),
		approve: useDocMutation(batchRecordKeys, (revision: number) =>
			api.approve(id, revision),
		),
		reject: useDocMutation(batchRecordKeys, (reason: string) =>
			api.reject(id, reason),
		),
	};
}
