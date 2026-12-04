import { useMutation, useQueryClient } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type { CreateStockOpeningInput } from "#/api/stock-opening-api";
import { lotKeys } from "#/features/lots/queries";
import { useStockDocMutations } from "#/features/stock-docs/hooks";
import { openingKeys } from "./queries";

export function useCreateOpening() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (input: CreateStockOpeningInput) =>
			globalServices.stockOpening.create(input),
		onSuccess: ({ data }) => {
			queryClient.setQueryData(openingKeys.detail(data.id), data);
			return queryClient.invalidateQueries({ queryKey: openingKeys.lists() });
		},
	});
}

/** Ghi sổ / huỷ tạo / đảo lô → làm mới danh sách lô */
export function useOpeningMutations(id: string) {
	return useStockDocMutations(globalServices.stockOpening, openingKeys, id, [
		lotKeys.all,
	]);
}
