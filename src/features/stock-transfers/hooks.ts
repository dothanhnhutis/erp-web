import { useMutation, useQueryClient } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type { CreateStockTransferInput } from "#/api/stock-transfer-api";
import { lotKeys } from "#/features/lots/queries";
import { useStockDocMutations } from "#/features/stock-docs/hooks";
import { transferKeys } from "./queries";

export function useCreateTransfer() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (input: CreateStockTransferInput) =>
			globalServices.stockTransfer.create(input),
		onSuccess: ({ data }) => {
			queryClient.setQueryData(transferKeys.detail(data.id), data);
			return queryClient.invalidateQueries({ queryKey: transferKeys.lists() });
		},
	});
}

/** Ghi sổ / huỷ đổi tồn theo vị trí của lô → làm mới lô */
export function useTransferMutations(id: string) {
	return useStockDocMutations(globalServices.stockTransfer, transferKeys, id, [
		lotKeys.all,
	]);
}
