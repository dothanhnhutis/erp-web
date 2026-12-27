import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import type { CaseContent, CaseListQuery } from "#/api/case-api";
import { useDocMutation } from "../doc-hooks";
import type { CaseKind } from "./kinds";

export const caseListQueryOptions = (kind: CaseKind, query: CaseListQuery) =>
	queryOptions({
		queryKey: kind.keys.list(query),
		queryFn: async () => (await kind.api.list(query)).data,
		placeholderData: keepPreviousData,
	});

export const caseDetailQueryOptions = (kind: CaseKind, id: string) =>
	queryOptions({
		queryKey: kind.keys.detail(id),
		queryFn: async () => (await kind.api.get(id)).data,
	});

export function useCreateCase({ keys, api, also }: CaseKind) {
	return useDocMutation(
		keys,
		(content: CaseContent) => api.create(content),
		also,
	);
}

export function useCaseMutations({ keys, api, also }: CaseKind, id: string) {
	return {
		update: useDocMutation(
			keys,
			({ revision, content }: { revision: number; content: CaseContent }) =>
				api.update(id, revision, content),
		),
		submit: useDocMutation(keys, () => api.submit(id)),
		approve: useDocMutation(
			keys,
			(revision: number) => api.approve(id, revision),
			also,
		),
		reject: useDocMutation(keys, (reason: string) => api.reject(id, reason)),
		cancel: useDocMutation(keys, (reason: string) => api.cancel(id, reason)),
	};
}
