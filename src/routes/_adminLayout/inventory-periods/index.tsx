import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { LockIcon } from "lucide-react";
import { useState } from "react";
import type { InventoryPeriod } from "#/api/inventory-period-api";
import {
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { InfoItem } from "#/components/common/info-item";
import { PageHeader } from "#/components/common/page-header";
import { StatusBadge } from "#/components/common/status-badge";
import { Button, buttonVariants } from "#/components/ui/button";
import { Card, CardContent } from "#/components/ui/card";
import { Input } from "#/components/ui/input";
import { requirePermission } from "#/features/auth/guards";
import {
	formatPeriod,
	PERIOD_RE,
	periodStatusMap,
} from "#/features/inventory-periods/constants";
import { periodListQueryOptions } from "#/features/inventory-periods/queries";
import { formatDateTime, formatNumber, userName } from "#/lib/format";

export const Route = createFileRoute("/_adminLayout/inventory-periods/")({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_VIEW"),
	loader: ({ context }) => {
		void context.queryClient.prefetchQuery(periodListQueryOptions);
	},
	component: InventoryPeriodsPage,
});

const col = createDataTableColumns<InventoryPeriod>();
const columns = col.columns([
	col.accessor("period", {
		header: "Kỳ",
		meta: { className: "font-mono font-medium" },
		cell: ({ getValue }) => formatPeriod(getValue()),
	}),
	col.accessor("status", {
		header: "Trạng thái",
		cell: ({ getValue }) => (
			<StatusBadge status={getValue()} map={periodStatusMap} />
		),
	}),
	col.display({
		id: "closed",
		header: "Khoá sổ",
		cell: ({ row: { original: p } }) => (
			<div className="text-sm">
				<div>{userName(p.closed_by)}</div>
				<div className="text-xs text-muted-foreground">
					{formatDateTime(p.closed_at)}
				</div>
			</div>
		),
	}),
	col.display({
		id: "reopened",
		header: "Mở lại",
		cell: ({ row: { original: p } }) =>
			p.reopened_by && p.reopened_at ? (
				<div className="max-w-72 text-sm">
					<div>{userName(p.reopened_by)}</div>
					<div className="text-xs text-muted-foreground">
						{formatDateTime(p.reopened_at)}
					</div>
					{p.reopen_reason && (
						<div className="truncate text-xs" title={p.reopen_reason}>
							Lý do: {p.reopen_reason}
						</div>
					)}
				</div>
			) : (
				<span className="text-muted-foreground">—</span>
			),
	}),
	col.accessor("balance_count", {
		header: "Dòng tồn đã chụp",
		meta: {
			className: "text-right tabular-nums",
			headerClassName: "text-right",
		},
		cell: ({ row: { original: p } }) =>
			p.status === "CLOSED" ? formatNumber(p.balance_count) : "—",
	}),
]);

function InventoryPeriodsPage() {
	const navigate = Route.useNavigate();
	const list = useQuery(periodListQueryOptions);
	const data = list.data;
	const [month, setMonth] = useState("");
	const nextIsDue =
		!!data?.next_to_close && data.next_to_close < data.current_period;

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Khoá sổ kho"
				description="Khoá sổ theo tháng, lần lượt từng kỳ: hệ thống chụp tồn cuối kỳ và từ chối mọi bút toán có ngày trong kỳ đã khoá. Chỉ mở lại được kỳ khoá gần nhất."
			/>

			{data && (
				<Card>
					<CardContent>
						<dl className="grid gap-4 sm:grid-cols-3">
							<InfoItem label="Kỳ khoá gần nhất">
								{data.latest_closed ? (
									<Link
										to="/inventory-periods/$period"
										params={{ period: data.latest_closed }}
										className="font-mono font-medium hover:underline"
									>
										{formatPeriod(data.latest_closed)}
									</Link>
								) : (
									<span className="text-muted-foreground">
										Chưa khoá kỳ nào
									</span>
								)}
							</InfoItem>
							<InfoItem label="Kỳ cần khoá tiếp">
								{data.next_to_close ? (
									<div className="flex flex-wrap items-center gap-2">
										<span className="font-mono font-medium">
											{formatPeriod(data.next_to_close)}
										</span>
										{nextIsDue ? (
											<Link
												to="/inventory-periods/$period"
												params={{ period: data.next_to_close }}
												className={buttonVariants({ size: "sm" })}
											>
												<LockIcon />
												Xem / khoá sổ
											</Link>
										) : (
											<span className="text-xs text-muted-foreground">
												khoá được sau khi tháng kết thúc
											</span>
										)}
									</div>
								) : (
									<span className="text-muted-foreground">
										Sổ kho chưa có bút toán nào
									</span>
								)}
							</InfoItem>
							<InfoItem label="Tháng hiện tại">
								<span className="font-mono">
									{formatPeriod(data.current_period)}
								</span>
							</InfoItem>
						</dl>
					</CardContent>
				</Card>
			)}

			<form
				className="flex flex-wrap items-center gap-2"
				onSubmit={(e) => {
					e.preventDefault();
					if (PERIOD_RE.test(month))
						navigate({
							to: "/inventory-periods/$period",
							params: { period: month },
						});
				}}
			>
				<span className="text-sm text-muted-foreground">Xem kỳ</span>
				<Input
					type="month"
					aria-label="Kỳ (tháng)"
					className="w-44"
					value={month}
					max={data?.current_period}
					onChange={(e) => setMonth(e.target.value)}
				/>
				<Button
					type="submit"
					variant="outline"
					disabled={!PERIOD_RE.test(month)}
				>
					Xem
				</Button>
			</form>

			<DataTable
				columns={columns}
				data={data?.items}
				getRowId={(p) => p.period}
				isLoading={list.isPending}
				isFetching={list.isFetching}
				error={list.error}
				onRetry={() => list.refetch()}
				onRowClick={(p) =>
					navigate({
						to: "/inventory-periods/$period",
						params: { period: p.period },
					})
				}
				emptyMessage="Chưa khoá sổ kỳ nào"
			/>
		</div>
	);
}
