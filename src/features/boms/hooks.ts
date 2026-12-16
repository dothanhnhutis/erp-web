import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isStaleError } from "#/api/api";
import type {
	BomContentInput,
	BomDetail,
	CreateBomInput,
	UpdateBomInput,
} from "#/api/bom-api";
import globalServices from "#/api/global";
import { bomKeys } from "./queries";

export function useCreateBom() {
	const queryClient = useQueryClient();
	const onSuccess = ({ data }: { data: BomDetail }) => {
		queryClient.setQueryData(bomKeys.detail(data.id), data);
		return queryClient.invalidateQueries({ queryKey: bomKeys.lists() });
	};
	return {
		create: useMutation({
			mutationFn: (input: CreateBomInput) => globalServices.bom.create(input),
			onSuccess,
		}),
		copy: useMutation({
			mutationFn: ({
				id,
				effectiveFrom,
			}: {
				id: string;
				effectiveFrom: string;
			}) => globalServices.bom.copy(id, effectiveFrom),
			onSuccess,
		}),
	};
}

export function useBomMutations(id: string) {
	const queryClient = useQueryClient();
	const api = globalServices.bom;
	const apply = ({ data }: { data: BomDetail }) => {
		queryClient.setQueryData(bomKeys.detail(id), data);
		return queryClient.invalidateQueries({ queryKey: bomKeys.lists() });
	};
	const reloadIfStale = (error: unknown) =>
		isStaleError(error)
			? queryClient.invalidateQueries({ queryKey: bomKeys.detail(id) })
			: undefined;
	return {
		update: useMutation({
			mutationFn: ({
				revision,
				input,
			}: {
				revision: number;
				input: UpdateBomInput;
			}) => api.update(id, revision, input),
			onSuccess: apply,
			onError: reloadIfStale,
		}),
		replaceContent: useMutation({
			mutationFn: ({
				revision,
				input,
			}: {
				revision: number;
				input: BomContentInput;
			}) => api.replaceContent(id, revision, input),
			onSuccess: apply,
			onError: reloadIfStale,
		}),
		submit: useMutation({
			mutationFn: () => api.submit(id),
			onSuccess: apply,
		}),
		approve: useMutation({
			mutationFn: (revision: number) => api.approve(id, revision),
			onSuccess: apply,
			onError: reloadIfStale,
		}),
		reject: useMutation({
			mutationFn: (reason: string) => api.reject(id, reason),
			onSuccess: apply,
		}),
		obsolete: useMutation({
			mutationFn: () => api.obsolete(id),
			onSuccess: apply,
		}),
		remove: useMutation({
			mutationFn: () => api.remove(id),
			onSuccess: () => {
				queryClient.removeQueries({ queryKey: bomKeys.detail(id) });
				return queryClient.invalidateQueries({ queryKey: bomKeys.lists() });
			},
		}),
	};
}
