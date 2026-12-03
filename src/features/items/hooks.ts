import { useMutation, useQueryClient } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type {
	CreateItemInput,
	ItemDetail,
	UpdateItemDocumentInput,
	UpdateItemInput,
	UploadItemDocumentInput,
} from "#/api/item-api";
import { vendorKeys } from "#/features/vendors/queries";
import { itemKeys } from "./queries";

export function useCreateItem() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (input: CreateItemInput) => globalServices.item.create(input),
		onSuccess: () =>
			queryClient.invalidateQueries({ queryKey: itemKeys.lists() }),
	});
}

/** Mọi thay đổi trên hàng hoá: làm mới chi tiết + danh sách (+ danh sách hàng của NCC) */
function useInvalidateItem(id: string) {
	const queryClient = useQueryClient();
	return () =>
		Promise.all([
			queryClient.invalidateQueries({ queryKey: itemKeys.detail(id) }),
			queryClient.invalidateQueries({ queryKey: itemKeys.lists() }),
			queryClient.invalidateQueries({ queryKey: vendorKeys.all }),
		]);
}

export function useUpdateItem(id: string) {
	const queryClient = useQueryClient();
	const invalidate = useInvalidateItem(id);
	return useMutation({
		mutationFn: (input: UpdateItemInput) =>
			globalServices.item.update(id, input),
		onSuccess: ({ data }) => {
			// PATCH trả `Item` (không có units / images) → ghép vào chi tiết đang có
			queryClient.setQueryData<ItemDetail>(itemKeys.detail(id), (prev) =>
				prev ? { ...prev, ...data } : prev,
			);
			return invalidate();
		},
	});
}

export function useDeleteItem() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (id: string) => globalServices.item.remove(id),
		onSuccess: (_, id) => {
			queryClient.removeQueries({ queryKey: itemKeys.detail(id) });
			return Promise.all([
				queryClient.invalidateQueries({ queryKey: itemKeys.lists() }),
				queryClient.invalidateQueries({ queryKey: vendorKeys.all }),
			]);
		},
	});
}

export function useConversionMutations(itemId: string) {
	const invalidate = useInvalidateItem(itemId);
	return {
		save: useMutation({
			mutationFn: ({ uomId, factor }: { uomId: string; factor: string }) =>
				globalServices.item.putConversion(itemId, uomId, factor),
			onSuccess: invalidate,
		}),
		remove: useMutation({
			mutationFn: (uomId: string) =>
				globalServices.item.deleteConversion(itemId, uomId),
			onSuccess: invalidate,
		}),
	};
}

export function useImageMutations(itemId: string) {
	const invalidate = useInvalidateItem(itemId);
	return {
		upload: useMutation({
			mutationFn: (file: File) => globalServices.item.uploadImage(itemId, file),
			onSuccess: invalidate,
		}),
		setPrimary: useMutation({
			mutationFn: (imageId: string) =>
				globalServices.item.setPrimaryImage(itemId, imageId),
			onSuccess: invalidate,
		}),
		remove: useMutation({
			mutationFn: (imageId: string) =>
				globalServices.item.deleteImage(itemId, imageId),
			onSuccess: invalidate,
		}),
	};
}

export function useDocumentMutations(itemId: string) {
	const queryClient = useQueryClient();
	const invalidate = () =>
		queryClient.invalidateQueries({ queryKey: itemKeys.documents(itemId) });
	return {
		upload: useMutation({
			mutationFn: (input: UploadItemDocumentInput) =>
				globalServices.item.uploadDocument(itemId, input),
			onSuccess: invalidate,
		}),
		update: useMutation({
			mutationFn: ({
				documentId,
				input,
			}: {
				documentId: string;
				input: UpdateItemDocumentInput;
			}) => globalServices.item.updateDocument(itemId, documentId, input),
			onSuccess: invalidate,
		}),
		remove: useMutation({
			mutationFn: (documentId: string) =>
				globalServices.item.deleteDocument(itemId, documentId),
			onSuccess: invalidate,
		}),
	};
}
