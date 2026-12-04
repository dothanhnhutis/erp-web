import {
	type InfiniteData,
	useMutation,
	useQueryClient,
} from "@tanstack/react-query";
import globalServices from "#/api/global";
import type {
	Notification,
	UpdatePreferencesInput,
} from "#/api/notification-api";
import type { Page } from "#/api/types";
import { notificationKeys } from "./queries";

type InboxData = InfiniteData<Page<Notification>>;

const markIn = (items: Notification[], id: string, now: string) =>
	items.map((n) => (n.id === id && !n.read_at ? { ...n, read_at: now } : n));

/** Đánh dấu đã đọc: cập nhật ngay trong cache, SSE / tải lại số chưa đọc sau */
export function useMarkRead() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (id: string) => globalServices.notification.markRead(id),
		onSuccess: (_, id) => {
			const now = new Date().toISOString();
			queryClient.setQueriesData<InboxData>(
				{ queryKey: [...notificationKeys.lists(), "inbox"] },
				(data) =>
					data && {
						...data,
						pages: data.pages.map((page) => ({
							...page,
							items: markIn(page.items, id, now),
						})),
					},
			);
			queryClient.setQueriesData<Page<Notification>>(
				{ queryKey: [...notificationKeys.lists(), "page"] },
				(data) => data && { ...data, items: markIn(data.items, id, now) },
			);
			queryClient.setQueryData<number>(notificationKeys.unreadCount(), (c) =>
				c ? c - 1 : c,
			);
		},
	});
}

export function useMarkAllRead() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: () => globalServices.notification.markAllRead(),
		onSuccess: () => {
			queryClient.setQueryData(notificationKeys.unreadCount(), 0);
			return queryClient.invalidateQueries({
				queryKey: notificationKeys.lists(),
			});
		},
	});
}

export function useUpdatePreferences() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (input: UpdatePreferencesInput) =>
			globalServices.notification.updatePreferences(input),
		onSuccess: ({ data }) =>
			queryClient.setQueryData(notificationKeys.preferences(), data),
	});
}
