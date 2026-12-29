import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, type LinkProps } from "@tanstack/react-router";
import {
	AlertTriangleIcon,
	BellIcon,
	ClipboardCheckIcon,
	FactoryIcon,
	FlaskConicalIcon,
	type LucideIcon,
	PackageOpenIcon,
	ReceiptTextIcon,
	TimerIcon,
	TruckIcon,
	WalletIcon,
} from "lucide-react";
import type React from "react";
import type { Page } from "#/api/types";
import { CodeName } from "#/components/common/code-name";
import { PageHeader } from "#/components/common/page-header";
import { StatusBadge } from "#/components/common/status-badge";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { Skeleton } from "#/components/ui/skeleton";
import { usePermission } from "#/features/auth/permissions";
import { authQueryOptions } from "#/features/auth/queries";
import { bomListQueryOptions } from "#/features/boms/queries";
import { lotsListQueryOptions } from "#/features/lots/queries";
import { severityDot } from "#/features/notifications/constants";
import { useMarkRead } from "#/features/notifications/hooks";
import { notificationLink } from "#/features/notifications/links";
import {
	notificationPageQueryOptions,
	unreadCountQueryOptions,
} from "#/features/notifications/queries";
import { orderStatusMap } from "#/features/production-orders/constants";
import { productionOrderListQueryOptions } from "#/features/production-orders/queries";
import { poListQueryOptions } from "#/features/purchase-orders/queries";
import { alertSummaryQueryOptions } from "#/features/stock-reports/queries";
import { viListQueryOptions } from "#/features/vendor-invoices/queries";
import {
	payableInvoicesQueryOptions,
	vpListQueryOptions,
} from "#/features/vendor-payments/queries";
import { formatDate, formatNumber, formatRelativeTime } from "#/lib/format";
import { cn } from "#/lib/utils";

export const Route = createFileRoute("/_adminLayout/dashboard")({
	component: DashboardPage,
});

const COUNT = { page: 1, page_size: 1 } as const;
const total = (data: Page<unknown> | undefined) => data?.pagination.total;

function DashboardPage() {
	const { data: user } = useQuery(authQueryOptions);
	const canStock = usePermission("STOCK_VIEW");
	const canQc = usePermission("LOT_QC");
	const canBomApprove = usePermission("BOM_APPROVE");
	const canViApprove = usePermission("VENDOR_INVOICE_APPROVE");
	const canPaymentView = usePermission("VENDOR_PAYMENT_VIEW");
	const canPaymentApprove = usePermission("VENDOR_PAYMENT_APPROVE");
	const canReceive = usePermission("GOODS_RECEIPT_CREATE");
	const canProduction = usePermission("PRODUCTION_ORDER_VIEW");

	const alerts = useQuery({ ...alertSummaryQueryOptions, enabled: canStock });
	const qcLots = useQuery({
		...lotsListQueryOptions({ ...COUNT, status: "QUARANTINE" }),
		enabled: canStock && canQc,
	});
	const pendingBoms = useQuery({
		...bomListQueryOptions({ ...COUNT, status: "DRAFT", submitted: true }),
		enabled: canBomApprove,
	});
	const pendingVis = useQuery({
		...viListQueryOptions({ ...COUNT, status: "PENDING_APPROVAL" }),
		enabled: canViApprove,
	});
	const pendingPayments = useQuery({
		...vpListQueryOptions({ ...COUNT, status: "PENDING_APPROVAL" }),
		enabled: canPaymentView && canPaymentApprove,
	});
	const overdueInvoices = useQuery({
		...payableInvoicesQueryOptions({ ...COUNT, overdue: true }),
		enabled: canPaymentView,
	});
	const confirmedPos = useQuery({
		...poListQueryOptions({ ...COUNT, status: "CONFIRMED" }),
		enabled: canReceive,
	});
	const partialPos = useQuery({
		...poListQueryOptions({ ...COUNT, status: "PARTIALLY_RECEIVED" }),
		enabled: canReceive,
	});

	const taskList: (TaskProps | false)[] = [
		canStock &&
			canQc && {
				icon: FlaskConicalIcon,
				label: "Lô chờ kiểm nghiệm",
				query: qcLots,
				link: { to: "/lots", search: { preset: "qc" } },
			},
		canBomApprove && {
			icon: ClipboardCheckIcon,
			label: "Công thức chờ duyệt",
			query: pendingBoms,
			link: { to: "/boms", search: { preset: "pending" } },
		},
		canViApprove && {
			icon: ReceiptTextIcon,
			label: "Hoá đơn NCC chờ duyệt",
			query: pendingVis,
			link: { to: "/vendor-invoices", search: { status: "PENDING_APPROVAL" } },
		},
		canPaymentView &&
			canPaymentApprove && {
				icon: WalletIcon,
				label: "Phiếu chi chờ duyệt",
				query: pendingPayments,
				link: {
					to: "/vendor-payments",
					search: { status: "PENDING_APPROVAL" },
				},
			},
		canPaymentView && {
			icon: TimerIcon,
			label: "Hoá đơn NCC quá hạn",
			query: overdueInvoices,
			link: {
				to: "/payables",
				search: { view: "invoices", overdue: "true" },
			},
		},
		canReceive && {
			icon: TruckIcon,
			label: "PO chờ nhận hàng",
			query: {
				data:
					confirmedPos.data && partialPos.data
						? (total(confirmedPos.data) ?? 0) + (total(partialPos.data) ?? 0)
						: undefined,
				isPending: confirmedPos.isPending || partialPos.isPending,
			},
			link: { to: "/purchase-orders", search: { status: "CONFIRMED" } },
			hint: "Đã xác nhận hoặc đã nhận một phần",
		},
	];
	const tasks = taskList.filter((t): t is TaskProps => !!t);

	return (
		<div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6">
			<PageHeader
				title={`Xin chào${user?.username ? `, ${user.username}` : ""}`}
				description="Tổng quan việc cần làm hôm nay."
			/>

			{canStock && (
				<section className="space-y-3">
					<h2 className="flex items-center gap-2 font-medium">
						<AlertTriangleIcon className="size-4 text-amber-600 dark:text-amber-400" />
						Cảnh báo kho
					</h2>
					<div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
						<Stat
							label="Lô đã hết hạn"
							value={alerts.data?.expired}
							loading={alerts.isPending}
							tone="danger"
							link={{
								to: "/stock/alerts",
								search: { tab: "expiring", expired: "true" },
							}}
						/>
						<Stat
							label="Sắp hết hạn"
							value={alerts.data?.expiring}
							hint={
								alerts.data &&
								`Trong ${alerts.data.expiry_warning_days} ngày tới`
							}
							loading={alerts.isPending}
							tone="warning"
							link={{ to: "/stock/alerts", search: { tab: "expiring" } }}
						/>
						<Stat
							label="Đến hạn kiểm lại"
							value={alerts.data?.retest_due}
							hint={
								alerts.data &&
								`Trong ${alerts.data.retest_warning_days} ngày tới`
							}
							loading={alerts.isPending}
							tone="warning"
							link={{ to: "/stock/alerts", search: { tab: "retest" } }}
						/>
						<Stat
							label="Dưới tồn tối thiểu"
							value={alerts.data?.low_stock}
							loading={alerts.isPending}
							tone="warning"
							link={{ to: "/stock/alerts", search: { tab: "low-stock" } }}
						/>
					</div>
				</section>
			)}

			{tasks.length > 0 && (
				<section className="space-y-3">
					<h2 className="flex items-center gap-2 font-medium">
						<PackageOpenIcon className="size-4 text-muted-foreground" />
						Việc chờ xử lý
					</h2>
					<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
						{tasks.map((t) => (
							<Task key={t.label} {...t} />
						))}
					</div>
				</section>
			)}

			<div className="grid gap-6 lg:grid-cols-2">
				{canProduction && <ProductionCard />}
				<NotificationsCard />
			</div>
		</div>
	);
}

type Tone = "danger" | "warning" | "neutral";

const toneClass: Record<Tone, string> = {
	danger: "text-destructive",
	warning: "text-amber-700 dark:text-amber-400",
	neutral: "text-foreground",
};

function Stat({
	label,
	value,
	hint,
	loading,
	tone,
	link,
}: {
	label: string;
	value: number | undefined;
	hint?: React.ReactNode;
	loading: boolean;
	tone: Tone;
	link: LinkProps;
}) {
	return (
		<Link
			{...link}
			className="rounded-2xl border bg-card p-4 transition-colors hover:bg-muted/50"
		>
			<div className="text-sm text-muted-foreground">{label}</div>
			{loading ? (
				<Skeleton className="mt-2 h-8 w-12" />
			) : (
				<div
					className={cn(
						"mt-1 text-3xl font-semibold tabular-nums",
						value ? toneClass[tone] : "text-muted-foreground",
					)}
				>
					{formatNumber(value ?? 0)}
				</div>
			)}
			{hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
		</Link>
	);
}

type TaskProps = {
	icon: LucideIcon;
	label: string;
	query: {
		data: Page<unknown> | number | undefined;
		isPending: boolean;
	};
	link: LinkProps;
	hint?: string;
};

function Task({ icon: Icon, label, query, link, hint }: TaskProps) {
	const value = typeof query.data === "number" ? query.data : total(query.data);
	return (
		<Link
			{...link}
			className="flex items-center gap-3 rounded-2xl border bg-card p-4 transition-colors hover:bg-muted/50"
		>
			<span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted">
				<Icon className="size-5 text-muted-foreground" />
			</span>
			<span className="min-w-0 flex-1">
				<span className="block text-sm text-muted-foreground">{label}</span>
				{hint && (
					<span className="block text-xs text-muted-foreground">{hint}</span>
				)}
			</span>
			{query.isPending ? (
				<Skeleton className="h-7 w-8" />
			) : (
				<span
					className={cn(
						"text-2xl font-semibold tabular-nums",
						!value && "text-muted-foreground",
					)}
				>
					{formatNumber(value ?? 0)}
				</span>
			)}
		</Link>
	);
}

function ProductionCard() {
	const inProgress = useQuery(
		productionOrderListQueryOptions({
			page: 1,
			page_size: 5,
			status: "IN_PROGRESS",
			sort: "planned_end:asc",
		}),
	);
	const released = useQuery(
		productionOrderListQueryOptions({
			page: 1,
			page_size: 5,
			status: "RELEASED",
			sort: "planned_start:asc",
		}),
	);
	const orders = [
		...(inProgress.data?.items ?? []),
		...(released.data?.items ?? []),
	].slice(0, 6);
	const loading = inProgress.isPending || released.isPending;
	const failed = inProgress.isError || released.isError;

	return (
		<Card>
			<CardHeader>
				<CardTitle className="flex items-center gap-2">
					<FactoryIcon className="size-4" />
					Lệnh sản xuất đang chạy
				</CardTitle>
				<CardDescription>
					{formatNumber(total(inProgress.data) ?? 0)} đang sản xuất ·{" "}
					{formatNumber(total(released.data) ?? 0)} đã phát, chờ xuất NVL
				</CardDescription>
			</CardHeader>
			<CardContent>
				{loading ? (
					<ListSkeleton />
				) : failed ? (
					<p className="text-sm text-destructive">
						Không tải được danh sách lệnh sản xuất.
					</p>
				) : orders.length === 0 ? (
					<p className="text-sm text-muted-foreground">
						Không có lệnh nào đang chạy.
					</p>
				) : (
					<ul className="divide-y">
						{orders.map((o) => (
							<li key={o.id}>
								<Link
									to="/production-orders/$orderId"
									params={{ orderId: o.id }}
									className="flex items-center gap-3 py-2.5 hover:text-foreground"
								>
									<span className="min-w-0 flex-1">
										<span className="block font-mono text-sm">
											{o.order_number}
										</span>
										<CodeName
											className="text-sm"
											name={o.item.name}
											code={o.item.code}
											note={`${formatNumber(o.planned_qty)} ${o.uom_code}`}
										/>
									</span>
									<span className="shrink-0 text-right text-xs text-muted-foreground">
										<StatusBadge status={o.status} map={orderStatusMap} />
										<span className="mt-1 block">
											đến {formatDate(o.planned_end)}
										</span>
									</span>
								</Link>
							</li>
						))}
					</ul>
				)}
				<Link
					to="/production-orders"
					className="mt-3 inline-block text-sm text-muted-foreground underline-offset-4 hover:underline"
				>
					Xem tất cả lệnh
				</Link>
			</CardContent>
		</Card>
	);
}

function NotificationsCard() {
	const list = useQuery(
		notificationPageQueryOptions({ page: 1, page_size: 6 }),
	);
	const { data: unread = 0 } = useQuery(unreadCountQueryOptions);
	const markRead = useMarkRead();
	const items = list.data?.items ?? [];

	return (
		<Card>
			<CardHeader>
				<CardTitle className="flex items-center gap-2">
					<BellIcon className="size-4" />
					Thông báo mới
				</CardTitle>
				<CardDescription>
					{unread > 0 ? `${formatNumber(unread)} chưa đọc` : "Đã đọc hết"}
				</CardDescription>
			</CardHeader>
			<CardContent>
				{list.isPending ? (
					<ListSkeleton />
				) : items.length === 0 ? (
					<p className="text-sm text-muted-foreground">Chưa có thông báo.</p>
				) : (
					<ul className="divide-y">
						{items.map((n) => {
							const link = notificationLink(n);
							const body = (
								<>
									<span
										className={cn(
											"mt-1.5 size-2 shrink-0 rounded-full",
											n.read_at ? "bg-transparent" : severityDot[n.severity],
										)}
									/>
									<span className="min-w-0 flex-1">
										<span
											className={cn(
												"block truncate text-sm",
												!n.read_at && "font-medium",
											)}
										>
											{n.title}
										</span>
										<span className="block text-xs text-muted-foreground">
											{formatRelativeTime(n.created_at)}
										</span>
									</span>
								</>
							);
							return (
								<li key={n.id}>
									{link ? (
										<Link
											{...link}
											className="flex gap-3 py-2.5"
											onClick={() => !n.read_at && markRead.mutate(n.id)}
										>
											{body}
										</Link>
									) : (
										<div className="flex gap-3 py-2.5">{body}</div>
									)}
								</li>
							);
						})}
					</ul>
				)}
				<Link
					to="/notifications"
					className="mt-3 inline-block text-sm text-muted-foreground underline-offset-4 hover:underline"
				>
					Xem tất cả thông báo
				</Link>
			</CardContent>
		</Card>
	);
}

function ListSkeleton() {
	return (
		<div className="space-y-2">
			{[0, 1, 2].map((i) => (
				<Skeleton key={i} className="h-10 w-full" />
			))}
		</div>
	);
}
