import { useMutation, useQueryClient } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type { CreateRoleInput, UpdateRoleInput } from "#/api/role-api";
import { authQueryKey } from "#/features/auth/queries";
import { userKeys } from "#/features/users/queries";
import { roleKeys } from "./queries";

function useInvalidateRoleData() {
	const queryClient = useQueryClient();
	return () =>
		Promise.all([
			queryClient.invalidateQueries({ queryKey: roleKeys.all }),
			queryClient.invalidateQueries({ queryKey: userKeys.all }),
			queryClient.invalidateQueries({ queryKey: authQueryKey }),
		]);
}

export function useCreateRole() {
	const invalidate = useInvalidateRoleData();
	return useMutation({
		mutationFn: (input: CreateRoleInput) => globalServices.role.create(input),
		onSuccess: invalidate,
	});
}

export function useUpdateRole(id: string) {
	const queryClient = useQueryClient();
	const invalidate = useInvalidateRoleData();
	return useMutation({
		mutationFn: (input: UpdateRoleInput) =>
			globalServices.role.update(id, input),
		onSuccess: ({ data }) => {
			queryClient.setQueryData(roleKeys.detail(id), data);
			return invalidate();
		},
	});
}

export function useDeleteRole() {
	const queryClient = useQueryClient();
	const invalidate = useInvalidateRoleData();
	return useMutation({
		mutationFn: (id: string) => globalServices.role.remove(id),
		onSuccess: (_, id) => {
			queryClient.removeQueries({ queryKey: roleKeys.detail(id) });
			return invalidate();
		},
	});
}
