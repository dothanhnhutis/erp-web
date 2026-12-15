import { useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import globalServices, { host } from "#/api/global";
import type { Notification } from "#/api/notification-api";
import { toast } from "#/components/ui/toast";
import { useMarkRead } from "./hooks";
import { notificationLink } from "./links";
import { notificationKeys } from "./queries";

const MAX_BACKOFF = 30_000;
const TOAST_MAX_AGE = 2 * 60_000;

const toastType = {
	INFO: "info",
	WARNING: "warning",
	CRITICAL: "error",
} as const;

export function useNotificationStream(enabled: boolean) {
	const queryClient = useQueryClient();
	const navigate = useNavigate();
	const markRead = useMarkRead();
	const latest = useRef({ navigate, markRead: markRead.mutate });
	latest.current = { navigate, markRead: markRead.mutate };

	useEffect(() => {
		if (!enabled || typeof EventSource === "undefined") return;
		let source: EventSource | null = null;
		let timer: ReturnType<typeof setTimeout> | undefined;
		let attempt = 0;
		let stopped = false;

		const onNotification = (event: MessageEvent<string>) => {
			let n: Notification;
			try {
				n = JSON.parse(event.data);
			} catch {
				return;
			}
			void queryClient.invalidateQueries({
				queryKey: notificationKeys.lists(),
			});
			if (n.read_at) return;
			if (Date.now() - new Date(n.created_at).getTime() > TOAST_MAX_AGE) return;
			const link = notificationLink(n);
			toast.add({
				type: toastType[n.severity] ?? "info",
				title: n.title,
				description: n.body,
				actionProps: link
					? {
							children: "Xem",
							onClick: () => {
								latest.current.markRead(n.id);
								void latest.current.navigate(link);
							},
						}
					: undefined,
			});
		};

		const open = () => {
			source = new EventSource(`${host}/notifications/stream`, {
				withCredentials: true,
			});
			source.onopen = () => {
				attempt = 0;
			};
			source.addEventListener("notification", onNotification);
			source.addEventListener("unread_count", (event) => {
				try {
					const { count } = JSON.parse((event as MessageEvent<string>).data);
					const before = queryClient.getQueryData<number>(
						notificationKeys.unreadCount(),
					);
					queryClient.setQueryData(notificationKeys.unreadCount(), count);
					if (before !== undefined && before !== count) {
						void queryClient.invalidateQueries({
							queryKey: notificationKeys.lists(),
						});
					}
				} catch {}
			});
			source.addEventListener("resync", () => {
				void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
			});
			source.onerror = () => {
				if (source?.readyState !== EventSource.CLOSED) return;
				source.close();
				reconnect();
			};
		};

		const reconnect = () => {
			const delay = Math.min(MAX_BACKOFF, 1000 * 2 ** attempt);
			attempt += 1;
			timer = setTimeout(async () => {
				if (stopped) return;
				try {
					const { data } = await globalServices.notification.unreadCount();
					queryClient.setQueryData(notificationKeys.unreadCount(), data.count);
				} catch {}
				if (stopped) return;
				void queryClient.invalidateQueries({
					queryKey: notificationKeys.lists(),
				});
				open();
			}, delay);
		};

		open();
		return () => {
			stopped = true;
			clearTimeout(timer);
			source?.close();
		};
	}, [enabled, queryClient]);
}
