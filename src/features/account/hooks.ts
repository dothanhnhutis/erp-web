import { useMutation, useQueryClient } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type { ChangePasswordInput, User } from "#/api/user-api";
import { authQueryKey } from "#/features/auth/queries";
import { accountKeys } from "./queries";

/** Cập nhật user trong cache /me (giữ các trường BE không trả lại, vd permissions) */
function useUpdateMeCache() {
	const queryClient = useQueryClient();
	return (patch: Partial<User>) =>
		queryClient.setQueryData<User | null>(authQueryKey, (old) =>
			old ? { ...old, ...patch } : old,
		);
}

export function useUpdateProfile() {
	const updateMe = useUpdateMeCache();
	return useMutation({
		mutationFn: (input: { username: string }) =>
			globalServices.user.updateMe(input),
		onSuccess: ({ data }) => updateMe(data),
	});
}

export function useUploadAvatar() {
	const updateMe = useUpdateMeCache();
	return useMutation({
		mutationFn: (file: File) => globalServices.user.uploadAvatar(file),
		onSuccess: ({ data }) => updateMe({ avatar: data }),
	});
}

export function useDeleteAvatar() {
	const updateMe = useUpdateMeCache();
	return useMutation({
		mutationFn: () => globalServices.user.deleteAvatar(),
		onSuccess: () => updateMe({ avatar: null }),
	});
}

export function useChangePassword() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (input: ChangePasswordInput) =>
			globalServices.user.changePassword(input),
		// BE đăng xuất mọi thiết bị khác → danh sách phiên thay đổi
		onSuccess: () =>
			queryClient.invalidateQueries({ queryKey: accountKeys.sessions() }),
	});
}

export function useRevokeSession() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (sessionId: string) =>
			globalServices.user.revokeMySession(sessionId),
		onSuccess: () =>
			queryClient.invalidateQueries({ queryKey: accountKeys.sessions() }),
	});
}

export function useRevokeOtherSessions() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: () => globalServices.user.revokeMyOtherSessions(),
		onSuccess: () =>
			queryClient.invalidateQueries({ queryKey: accountKeys.sessions() }),
	});
}
