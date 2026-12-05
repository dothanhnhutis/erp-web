import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCheckIcon, CheckIcon, SettingsIcon } from "lucide-react";
import { useMemo } from "react";
import * as z from "zod";
import type { Notification } from "#/api/notification-api";
import {
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { FilterSelect } from "#/components/common/filter-select";
import { PageHeader } from "#/components/common/page-header";
import { Button, buttonVariants } from "#/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { toast } from "#/components/ui/toast";
import {
	NOTIFICATION_TYPES,
	severityDot,
} from "#/features/notifications/constants";
import { useMarkAllRead, useMarkRead } from "#/features/notifications/hooks";
import { notificationLink } from "#/features/notifications/links";
import {
	notificationPageQueryOptions,
	preferencesQueryOptions,
	unreadCountQueryOptions,
} from "#/features/notifications/queries";
import { getErrorMessage } from "#/lib/form-errors";
import { formatDateTime, formatRelativeTime } from "#/lib/format";
import {
	enumSearch,
	listSearchSchema,
	listSearchSetters,
} from "#/lib/list-search";
import { cn } from "#/lib/utils";

const searchSchema = listSearchSchema
	.pick({ page: true, page_size: true })
	.extend({
		unread: z.boolean().optional().catch(undefined),
		type: enumSearch(NOTIFICATION_TYPES),
	});
type Search = z.infer<typeof searchSchema>;

const toQuery = (s: Search) => ({
	page: s.page,
	page_size: s.page_size,
	unread_only: s.unread || undefined,
	type: s.type,
});

export const Route = createFileRoute("/_adminLayout/notifications")({
	validateSearch: searchSchema,
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchQuery(
			notificationPageQueryOptions(toQuery(deps)),
		);
	},
	component: NotificationsPage,
});

const col = createDataTableColumns<Notification>();

/** Toàn bộ thông báo của user: lọc chưa đọc / theo loại, phân trang (mới nhất trước) */
function NotificationsPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const { setSearch, setFilter } = listSearchSetters<Search>(navigate);
	const list = useQuery(notificationPageQueryOptions(toQuery(search)));
	const { data: unread = 0 } = useQuery(unreadCountQueryOptions);
	// Nhãn loại thông báo do BE trả kèm tuỳ chọn email (chỉ các loại user nhận được)
	const prefs = useQuery(preferencesQueryOptions);
	const markRead = useMarkRead();
	const markAll = useMarkAllRead();

	const typeLabel = useMemo(
		() => new Map(prefs.data?.map((p) => [p.type, p.label])),
		[prefs.data],
	);
	const typeOptions = (prefs.data ?? []).map((p) => ({
		value: p.type,
		label: p.label,
	}));

	const columns = useMemo(
		() =>
			col.columns([
				col.accessor("created_at", {
					header: "Thời gian",
					meta: { className: "w-32 whitespace-nowrap text-sm" },
					cell: ({ getValue }) => (
						<span title={formatDateTime(getValue())}>
							{formatRelativeTime(getValue())}
						</span>
					),
				}),
				col.display({
					id: "source",
					header: "Nguồn",
					meta: { className: "w-36 min-w-28 whitespace-normal text-sm" },
					cell: ({ row: { original: n } }) =>
						n.created_by?.username ?? "Hệ thống",
				}),
				col.display({
					id: "type",
					header: "Loại",
					meta: { className: "w-48 min-w-36 whitespace-normal text-sm" },
					cell: ({ row: { original: n } }) => typeLabel.get(n.type) ?? n.type,
				}),
				col.display({
					id: "content",
					header: "Thông báo",
					// Cột chính, rộng nhất: chiếm phần còn lại, xuống dòng thay vì kéo bảng rộng ra
					meta: {
						className: "w-full min-w-72 whitespace-normal",
						mobile: "title",
					},
					cell: ({ row: { original: n } }) => (
						<div className="flex gap-3">
							<span
								className={cn(
									"mt-1.5 size-2 shrink-0 rounded-full",
									n.read_at ? "bg-transparent" : severityDot[n.severity],
								)}
							/>
							<div className="min-w-0">
								<div className={cn(!n.read_at && "font-medium")}>{n.title}</div>
								{/* Nội dung BE có xuống dòng (vd danh sách hàng) */}
								<div className="text-sm whitespace-pre-line text-muted-foreground">
									{n.body}
								</div>
							</div>
						</div>
					),
				}),
				col.display({
					id: "actions",
					meta: { className: "w-12 text-right" },
					cell: ({ row: { original: n } }) =>
						!n.read_at && (
							<Button
								variant="ghost"
								size="icon-sm"
								aria-label="Đánh dấu đã đọc"
								title="Đánh dấu đã đọc"
								disabled={markRead.isPending}
								onClick={(e) => {
									e.stopPropagation();
									markRead.mutate(n.id);
								}}
							>
								<CheckIcon />
							</Button>
						),
				}),
			]),
		[typeLabel, markRead],
	);

	const open = (n: Notification) => {
		if (!n.read_at) markRead.mutate(n.id);
		const link = notificationLink(n);
		if (link) void navigate(link);
	};

	return (
		<div className="mx-auto w-full max-w-6xl space-y-6 p-4 md:p-6">
			<PageHeader
				title="Thông báo"
				description="Mọi thông báo gửi cho bạn, mới nhất trước. Bấm một thông báo để mở chứng từ liên quan."
				actions={
					<>
						<Link
							to="/settings/notification"
							className={buttonVariants({ variant: "outline" })}
						>
							<SettingsIcon />
							Cài đặt email
						</Link>
						<Button
							disabled={unread === 0 || markAll.isPending}
							onClick={() =>
								markAll.mutate(undefined, {
									onSuccess: () =>
										toast.add({ type: "success", title: "Đã đọc hết" }),
									onError: (error) =>
										toast.add({ type: "error", title: getErrorMessage(error) }),
								})
							}
						>
							<CheckCheckIcon />
							Đọc hết
						</Button>
					</>
				}
			/>

			<div className="flex flex-wrap items-center gap-2">
				<Tabs
					value={search.unread ? "unread" : "all"}
					onValueChange={(v) =>
						setFilter({ unread: v === "unread" || undefined })
					}
				>
					<TabsList>
						<TabsTrigger value="all">Tất cả</TabsTrigger>
						<TabsTrigger value="unread">
							Chưa đọc{unread > 0 && ` (${unread})`}
						</TabsTrigger>
					</TabsList>
				</Tabs>
				<FilterSelect
					value={search.type}
					onChange={(type) => setFilter({ type })}
					options={typeOptions}
					allLabel="Mọi loại"
					className="w-full min-w-44 sm:w-auto sm:min-w-60"
				/>
			</div>

			<DataTable
				mobileCards
				columns={columns}
				data={list.data?.items}
				getRowId={(n) => n.id}
				isLoading={list.isPending}
				isFetching={list.isFetching}
				error={list.error}
				onRetry={() => list.refetch()}
				pagination={list.data?.pagination}
				onPageChange={(page) => setSearch({ page })}
				onPageSizeChange={(page_size) =>
					setSearch({ page_size, page: undefined })
				}
				onRowClick={open}
				rowActions={(n) => [
					!n.read_at && {
						label: "Đánh dấu đã đọc",
						icon: CheckIcon,
						onSelect: () => markRead.mutate(n.id),
					},
				]}
				emptyMessage={
					search.unread || search.type
						? "Không có thông báo nào khớp bộ lọc"
						: "Chưa có thông báo"
				}
			/>
		</div>
	);
}
