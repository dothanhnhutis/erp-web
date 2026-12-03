import type { UseQueryResult } from "@tanstack/react-query";
import { LaptopIcon, MonitorIcon, SmartphoneIcon } from "lucide-react";
import type { Session } from "#/api/user-api";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { Skeleton } from "#/components/ui/skeleton";
import { getErrorMessage } from "#/lib/form-errors";
import {
	describeUserAgent,
	formatDateTime,
	formatRelativeTime,
} from "#/lib/format";

const deviceIcon = {
	web: MonitorIcon,
	desktop: LaptopIcon,
	mobile: SmartphoneIcon,
} as const;

/** Phiên hiện tại lên đầu, còn lại theo lần hoạt động gần nhất */
export function sortSessions(sessions: Session[]) {
	return [...sessions].sort(
		(a, b) =>
			Number(b.current) - Number(a.current) ||
			b.last_seen_at.localeCompare(a.last_seen_at),
	);
}

export function sessionTitle(session: Session) {
	return session.device_name || describeUserAgent(session.user_agent);
}

/**
 * Danh sách phiên đăng nhập (dùng cho "của tôi" và trang quản trị người dùng).
 * `onRevoke` vắng mặt → không hiện nút đăng xuất.
 */
export function SessionList({
	query,
	onRevoke,
	emptyMessage = "Không có phiên đăng nhập nào",
}: {
	query: UseQueryResult<Session[]>;
	onRevoke?: (session: Session) => void;
	emptyMessage?: string;
}) {
	if (query.isPending) {
		return (
			<div className="space-y-3">
				<Skeleton className="h-14 w-full" />
				<Skeleton className="h-14 w-full" />
			</div>
		);
	}
	if (query.isError) {
		return (
			<div className="flex items-center justify-between gap-3 text-sm text-destructive">
				{getErrorMessage(query.error)}
				<Button variant="outline" size="sm" onClick={() => query.refetch()}>
					Thử lại
				</Button>
			</div>
		);
	}
	if (query.data.length === 0) {
		return <p className="text-sm text-muted-foreground">{emptyMessage}</p>;
	}
	return (
		<ul className="divide-y">
			{sortSessions(query.data).map((session) => (
				<SessionRow
					key={session.id}
					session={session}
					onRevoke={onRevoke && (() => onRevoke(session))}
				/>
			))}
		</ul>
	);
}

function SessionRow({
	session,
	onRevoke,
}: {
	session: Session;
	onRevoke?: () => void;
}) {
	const Icon = deviceIcon[session.device_type] ?? MonitorIcon;
	return (
		<li className="flex items-center gap-3 py-3">
			<Icon className="size-8 shrink-0 text-muted-foreground" />
			<div className="min-w-0 flex-1">
				<div className="flex flex-wrap items-center gap-2">
					<span className="truncate font-medium">{sessionTitle(session)}</span>
					{session.current && (
						<Badge className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
							Thiết bị này
						</Badge>
					)}
				</div>
				<p className="text-xs text-muted-foreground">
					{[
						session.ip_address,
						session.current
							? "Đang hoạt động"
							: `Hoạt động ${formatRelativeTime(session.last_seen_at)}`,
						`Đăng nhập ${formatDateTime(session.created_at)}`,
					]
						.filter(Boolean)
						.join(" · ")}
				</p>
			</div>
			{onRevoke && !session.current && (
				<Button variant="ghost" size="sm" onClick={onRevoke}>
					Đăng xuất
				</Button>
			)}
		</li>
	);
}
