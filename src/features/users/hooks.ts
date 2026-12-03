import { useMutation, useQueryClient } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type {
	CreateUserInput,
	UpdateUserInput,
	UserDetail,
} from "#/api/user-api";
import { roleKeys } from "#/features/roles/queries";
import { userKeys } from "./queries";

/** Ghi kết quả mới vào cache chi tiết, làm mới danh sách + số người dùng của vai trò */
function useApplyUser() {
	const queryClient = useQueryClient();
	return (user?: UserDetail) => {
		if (user) queryClient.setQueryData(userKeys.detail(user.id), user);
		return Promise.all([
			queryClient.invalidateQueries({ queryKey: userKeys.lists() }),
			queryClient.invalidateQueries({ queryKey: roleKeys.all }),
		]);
	};
}

export function useCreateUser() {
	const apply = useApplyUser();
	return useMutation({
		mutationFn: (input: CreateUserInput) => globalServices.user.create(input),
		onSuccess: () => apply(),
	});
}

export function useUpdateUser(id: string) {
	const apply = useApplyUser();
	return useMutation({
		mutationFn: (input: UpdateUserInput) =>
			globalServices.user.update(id, input),
		onSuccess: ({ data }) => apply(data),
	});
}

export function useSetUserStatus(id: string) {
	const queryClient = useQueryClient();
	const apply = useApplyUser();
	return useMutation({
		mutationFn: (status: "ACTIVE" | "DEACTIVATED") =>
			globalServices.user.setStatus(id, status),
		onSuccess: ({ data }) => {
			// Vô hiệu hoá → BE thu hồi mọi phiên của user
			queryClient.invalidateQueries({ queryKey: userKeys.sessions(id) });
			return apply(data);
		},
	});
}

export function useDeleteUser() {
	const queryClient = useQueryClient();
	const apply = useApplyUser();
	return useMutation({
		mutationFn: (id: string) => globalServices.user.remove(id),
		onSuccess: (_, id) => {
			queryClient.removeQueries({ queryKey: userKeys.detail(id) });
			return apply();
		},
	});
}

export function useResendActivation() {
	return useMutation({
		mutationFn: (id: string) => globalServices.user.resendActivation(id),
	});
}

export function useRevokeUserSession(userId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (sessionId: string) =>
			globalServices.user.revokeSession(userId, sessionId),
		onSuccess: () =>
			queryClient.invalidateQueries({ queryKey: userKeys.sessions(userId) }),
	});
}

export function useRevokeAllUserSessions(userId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: () => globalServices.user.revokeAllSessions(userId),
		onSuccess: () =>
			queryClient.invalidateQueries({ queryKey: userKeys.sessions(userId) }),
	});
}
