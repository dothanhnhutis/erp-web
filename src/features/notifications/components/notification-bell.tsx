import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import { BellIcon, CheckCheckIcon, SettingsIcon } from "lucide-react";
import { useState } from "react";
import type { Notification } from "#/api/notification-api";
import { Button, buttonVariants } from "#/components/ui/button";
import {
	Popover,
	PopoverContent,
	PopoverTrigger,
} from "#/components/ui/popover";
import { Skeleton } from "#/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { toast } from "#/components/ui/toast";
import { getErrorMessage } from "#/lib/form-errors";
import { formatDateTime, formatRelativeTime } from "#/lib/format";
import { cn } from "#/lib/utils";
import { severityDot } from "../constants";
import { useMarkAllRead, useMarkRead } from "../hooks";
import { notificationLink } from "../links";
import {
	notificationListQueryOptions,
	unreadCountQueryOptions,
} from "../queries";
import { useNotificationStream } from "../use-notification-stream";

/**
 * Chuông thông báo trên header: huy hiệu số chưa đọc + popover hộp thư. Mở kết nối SSE cho cả tab
 * (mỗi layout chỉ đặt một chuông).
 */
export function NotificationBell() {
	useNotificationStream(true);
	const [open, setOpen] = useState(false);
	const { data: unread = 0 } = useQuery(unreadCountQueryOptions);

	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger
				render={
					<Button
						variant="outline"
						size="icon-lg"
						className="relative"
						aria-label={
							unread > 0 ? `Thông báo (${unread} chưa đọc)` : "Thông báo"
						}
					/>
				}
			>
				<BellIcon />
				{unread > 0 && (
					<span className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1 text-[11px] font-medium text-white tabular-nums">
						{unread > 99 ? "99+" : unread}
					</span>
				)}
			</PopoverTrigger>
			<PopoverContent
				align="end"
				className="w-[min(26rem,calc(100vw-2rem))] p-0"
			>
				{open && <Inbox unread={unread} onClose={() => setOpen(false)} />}
			</PopoverContent>
		</Popover>
	);
}

function Inbox({ unread, onClose }: { unread: number; onClose: () => void }) {
	const [unreadOnly, setUnreadOnly] = useState(false);
	const list = useInfiniteQuery(notificationListQueryOptions(unreadOnly));
	const markAll = useMarkAllRead();
	const items = list.data?.pages.flatMap((p) => p.items) ?? [];

	return (
		<div className="flex max-h-[min(36rem,80vh)] flex-col">
			<div className="flex items-center justify-between gap-2 border-b px-4 py-3">
				<div className="font-medium">Thông báo</div>
				<div className="flex items-center gap-1">
					<Button
						variant="ghost"
						size="sm"
						disabled={unread === 0 || markAll.isPending}
						onClick={() =>
							markAll.mutate(undefined, {
								onError: (error) =>
									toast.add({ type: "error", title: getErrorMessage(error) }),
							})
						}
					>
						<CheckCheckIcon />
						Đọc hết
					</Button>
					<Link
						to="/settings/notification"
						aria-label="Cài đặt thông báo"
						title="Cài đặt thông báo"
						className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
						onClick={onClose}
					>
						<SettingsIcon />
					</Link>
				</div>
			</div>
			<div className="px-4 pt-3">
				<Tabs
					value={unreadOnly ? "unread" : "all"}
					onValueChange={(v) => setUnreadOnly(v === "unread")}
				>
					<TabsList>
						<TabsTrigger value="all">Tất cả</TabsTrigger>
						<TabsTrigger value="unread">
							Chưa đọc{unread > 0 && ` (${unread})`}
						</TabsTrigger>
					</TabsList>
				</Tabs>
			</div>
			<div className="min-h-0 flex-1 overflow-y-auto p-2">
				{list.isPending ? (
					<div className="space-y-2 p-2">
						{[0, 1, 2].map((i) => (
							<Skeleton key={i} className="h-14 w-full" />
						))}
					</div>
				) : list.error ? (
					<div className="p-4 text-center text-sm text-destructive">
						{getErrorMessage(list.error, "Không tải được thông báo")}
						<div>
							<Button
								variant="outline"
								size="sm"
								className="mt-2"
								onClick={() => list.refetch()}
							>
								Thử lại
							</Button>
						</div>
					</div>
				) : items.length === 0 ? (
					<p className="p-6 text-center text-sm text-muted-foreground">
						{unreadOnly ? "Không có thông báo chưa đọc" : "Chưa có thông báo"}
					</p>
				) : (
					<ul className="space-y-1">
						{items.map((n) => (
							<NotificationItem key={n.id} n={n} onOpen={onClose} />
						))}
					</ul>
				)}
				{list.hasNextPage && (
					<div className="p-2 text-center">
						<Button
							variant="ghost"
							size="sm"
							disabled={list.isFetchingNextPage}
							onClick={() => list.fetchNextPage()}
						>
							Tải thêm
						</Button>
					</div>
				)}
			</div>
			<div className="border-t p-2 text-center">
				<Link
					to="/notifications"
					search={unreadOnly ? { unread: true } : {}}
					className={buttonVariants({ variant: "ghost", size: "sm" })}
					onClick={onClose}
				>
					Xem tất cả thông báo
				</Link>
			</div>
		</div>
	);
}

function NotificationItem({
	n,
	onOpen,
}: {
	n: Notification;
	onOpen: () => void;
}) {
	const navigate = useNavigate();
	const markRead = useMarkRead();
	const link = notificationLink(n);
	const unread = !n.read_at;

	return (
		<li>
			<button
				type="button"
				className={cn(
					"flex w-full gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-muted",
					unread && "bg-muted/50",
				)}
				onClick={() => {
					if (unread) markRead.mutate(n.id);
					if (link) {
						onOpen();
						void navigate(link);
					}
				}}
			>
				<span
					className={cn(
						"mt-1.5 size-2 shrink-0 rounded-full",
						unread ? severityDot[n.severity] : "bg-transparent",
					)}
				/>
				<span className="min-w-0 flex-1">
					<span
						className={cn(
							"block text-sm",
							unread ? "font-medium" : "text-muted-foreground",
						)}
					>
						{n.title}
					</span>
					<span className="line-clamp-2 text-xs text-muted-foreground">
						{n.body}
					</span>
					<span
						className="mt-0.5 block text-[11px] text-muted-foreground"
						title={formatDateTime(n.created_at)}
					>
						{formatRelativeTime(n.created_at)}
						{n.created_by?.username && ` · ${n.created_by.username}`}
					</span>
				</span>
			</button>
		</li>
	);
}
