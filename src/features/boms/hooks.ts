import { useMutation, useQueryClient } from "@tanstack/react-query";
import type {
	BomContentInput,
	BomDetail,
	CreateBomInput,
	UpdateBomInput,
} from "#/api/bom-api";
import globalServices from "#/api/global";
import { bomKeys } from "./queries";

/** Tạo công thức / chép sang version mới: ghi chi tiết vào cache, làm mới danh sách */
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

/** Thao tác trên một công thức: chi tiết trả về ghi thẳng vào cache */
export function useBomMutations(id: string) {
	const queryClient = useQueryClient();
	const api = globalServices.bom;
	const apply = ({ data }: { data: BomDetail }) => {
		queryClient.setQueryData(bomKeys.detail(id), data);
		return queryClient.invalidateQueries({ queryKey: bomKeys.lists() });
	};
	return {
		update: useMutation({
			mutationFn: (input: UpdateBomInput) => api.update(id, input),
			onSuccess: apply,
		}),
		replaceContent: useMutation({
			mutationFn: (input: BomContentInput) => api.replaceContent(id, input),
			onSuccess: apply,
		}),
		submit: useMutation({
			mutationFn: () => api.submit(id),
			onSuccess: apply,
		}),
		approve: useMutation({
			mutationFn: () => api.approve(id),
			onSuccess: apply,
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
