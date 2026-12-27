import { useMutation, useQueryClient } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type {
	ItemSpecContent,
	QualityDoc,
	TestReportContent,
} from "#/api/quality-api";
import { lotKeys } from "#/features/lots/queries";
import { useDocMutation, useDocRemoval } from "./doc-hooks";
import { qualityFileKeys, reportKeys, specKeys } from "./queries";

export function useAttachQualityFile(doc: QualityDoc, id: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({ file, notes }: { file: File; notes: string | null }) =>
			globalServices.qualityFile.attach(doc, id, file, notes),
		onSuccess: ({ data }) =>
			queryClient.setQueryData(qualityFileKeys.doc(doc, id), data),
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
