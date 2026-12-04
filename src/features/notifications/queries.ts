import {
	infiniteQueryOptions,
	keepPreviousData,
	queryOptions,
} from "@tanstack/react-query";
import globalServices from "#/api/global";
import type { NotificationListQuery } from "#/api/notification-api";

export const NOTIFICATION_PAGE_SIZE = 20;

export const notificationKeys = {
	all: ["notifications"] as const,
	/** Gốc của mọi danh sách (SSE / đọc hết làm mới cả nhánh) */
	lists: () => [...notificationKeys.all, "list"] as const,
	/** Hộp thư trên chuông (tải thêm) */
	inbox: (unreadOnly: boolean) =>
		[...notificationKeys.lists(), "inbox", { unreadOnly }] as const,
	/** Trang `/notifications` (phân trang) */
	page: (query: NotificationListQuery) =>
		[...notificationKeys.lists(), "page", query] as const,
	unreadCount: () => [...notificationKeys.all, "unread-count"] as const,
	preferences: () => [...notificationKeys.all, "preferences"] as const,
};

/** Hộp thư (mới nhất trước), tải thêm theo trang */
export const notificationListQueryOptions = (unreadOnly: boolean) =>
	infiniteQueryOptions({
		queryKey: notificationKeys.inbox(unreadOnly),
		queryFn: async ({ pageParam }) =>
			(
				await globalServices.notification.list({
					page: pageParam,
					page_size: NOTIFICATION_PAGE_SIZE,
					unread_only: unreadOnly || undefined,
				})
			).data,
		initialPageParam: 1,
		getNextPageParam: (last) =>
			last.pagination.page * last.pagination.page_size < last.pagination.total
				? last.pagination.page + 1
				: undefined,
	});

/** Một trang thông báo (trang `/notifications`) */
export const notificationPageQueryOptions = (query: NotificationListQuery) =>
	queryOptions({
		queryKey: notificationKeys.page(query),
		queryFn: async () => (await globalServices.notification.list(query)).data,
		placeholderData: keepPreviousData,
	});

/** Số chưa đọc: tải một lần, sau đó SSE `unread_count` cập nhật */
export const unreadCountQueryOptions = queryOptions({
	queryKey: notificationKeys.unreadCount(),
	queryFn: async () =>
		(await globalServices.notification.unreadCount()).data.count,
	staleTime: 60_000,
});

export const preferencesQueryOptions = queryOptions({
	queryKey: notificationKeys.preferences(),
	queryFn: async () => (await globalServices.notification.preferences()).data,
});
