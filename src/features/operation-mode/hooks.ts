import { useMutation, useQueryClient } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type { OperationMode } from "#/api/operation-mode-api";

export function useChangeOperationMode() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (input: { mode: OperationMode; reason: string }) =>
			globalServices.operationMode.change(input.mode, input.reason),
		onSuccess: () => queryClient.invalidateQueries(),
	});
}
