import { useMutation, useQueryClient } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type { CreateUomInput, UpdateUomInput } from "#/api/uom-api";
import { itemKeys } from "#/features/items/queries";
import { uomKeys } from "./queries";

function useInvalidateUoms() {
	const queryClient = useQueryClient();
	return () =>
		Promise.all([
			queryClient.invalidateQueries({ queryKey: uomKeys.all }),
			// Tên / trạng thái đơn vị hiện trong hàng hoá và bảng quy đổi
			queryClient.invalidateQueries({ queryKey: itemKeys.all }),
		]);
}

export function useSaveUom(id?: string) {
	const invalidate = useInvalidateUoms();
	return useMutation({
		mutationFn: (input: CreateUomInput | UpdateUomInput) =>
			id
				? globalServices.uom.update(id, input)
				: globalServices.uom.create(input as CreateUomInput),
		onSuccess: invalidate,
	});
}

export function useDeleteUom() {
	const invalidate = useInvalidateUoms();
	return useMutation({
		mutationFn: (id: string) => globalServices.uom.remove(id),
		onSuccess: invalidate,
	});
}
