import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import {
	BarChart3Icon,
	CircleAlertIcon,
	CircleCheckIcon,
	LockIcon,
	LockOpenIcon,
} from "lucide-react";
import { useState } from "react";
import type { InventoryPeriodDetail } from "#/api/inventory-period-api";
import {
	EventBadge,
	HistoryCard,
	Timeline,
	TimelineItem,
} from "#/components/common/audit-timeline";
import { ConfirmDialog } from "#/components/common/confirm-dialog";
import { InfoItem } from "#/components/common/info-item";
import { PageHeader } from "#/components/common/page-header";
import { StatusBadge } from "#/components/common/status-badge";
import { Button, buttonVariants } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "#/components/ui/table";
import { requirePermission } from "#/features/auth/guards";
import { usePermission } from "#/features/auth/permissions";
import {
	formatPeriod,
	PERIOD_RE,
	periodStatusMap,
} from "#/features/inventory-periods/constants";
import { usePeriodMutations } from "#/features/inventory-periods/hooks";
import { periodDetailQueryOptions } from "#/features/inventory-periods/queries";
import { DocLink } from "#/features/stock-docs/components/doc-link";
import { stockDocKindLabels } from "#/features/stock-docs/constants";
import { monthRange } from "#/features/stock-reports/constants";
import {
	formatDate,
	formatDateTime,
	formatNumber,
	userName,
} from "#/lib/format";
import { runAction } from "#/lib/run-action";

export const Route = createFileRoute("/_adminLayout/inventory-periods/$period")(
	{
		beforeLoad: ({ context, location }) =>
			requirePermission(context.queryClient, location, "STOCK_VIEW"),
		loader: ({ context, params }) => {
			if (!PERIOD_RE.test(params.period)) throw notFound();
			return context.queryClient.ensureQueryData(
				periodDetailQueryOptions(params.period),
			);
		},
		component: PeriodDetailPage,
	},
);

function PeriodDetailPage() {
	const { period } = Route.useParams();
	const { data } = useSuspenseQuery(periodDetailQueryOptions(period));
	const canClose = usePermission("INVENTORY_PERIOD_CLOSE");
	const { close, reopen } = usePeriodMutations(period);
	const [dialog, setDialog] = useState<"close" | "reopen" | null>(null);
	const label = formatPeriod(period);
	const range = monthRange(period);

	return (
		<div className="mx-auto w-full max-w-5xl space-y-6 p-4 md:p-6">
			<PageHeader
				crumb={label}
				back={{ to: "/inventory-periods", label: "Khoá sổ kho" }}
				title={
					<span className="flex flex-wrap items-center gap-3">
						Kỳ kho {label}
						<StatusBadge status={data.status} map={periodStatusMap} />
					</span>
				}
				description={`Từ ${formatDate(range.from)} đến ${formatDate(range.to)}`}
				actions={
					<>
						<Link
							to="/stock/summary"
							search={{ from: range.from, to: range.to }}
							className={buttonVariants({ variant: "outline" })}
						>
							<BarChart3Icon />
							Nhập – xuất – tồn kỳ này
						</Link>
						{canClose && data.can_reopen && (
							<Button variant="outline" onClick={() => setDialog("reopen")}>
								<LockOpenIcon />
								Mở lại kỳ
							</Button>
						)}
						{canClose && data.status === "OPEN" && (
							<Button
								disabled={!data.can_close}
								title={data.close_blocked_reason ?? undefined}
								onClick={() => setDialog("close")}
							>
								<LockIcon />
								Khoá sổ
							</Button>
						)}
					</>
				}
			/>

			<StatusCard detail={data} />
			<CountingCard detail={data} />
			<DraftsCard detail={data} />
			<EventsCard detail={data} />

			<ConfirmDialog
				open={dialog === "close"}
				onOpenChange={(open) => setDialog(open ? "close" : null)}
				title={`Khoá sổ kỳ ${label}?`}
				description={
					<>
						Hệ thống chụp tồn cuối kỳ của mọi lô × vị trí; sau đó mọi bút toán
						có ngày tới hết {formatDate(range.to)} (ghi sổ, huỷ phiếu) bị từ
						chối.
						{data.draft_document_count > 0 &&
							` Còn ${data.draft_document_count} phiếu nháp có ngày trong kỳ: phải đổi ngày sang kỳ sau mới ghi sổ được.`}
					</>
				}
				confirmLabel="Khoá sổ"
				onConfirm={() =>
					runAction(() => close.mutateAsync(), `Đã khoá sổ kỳ ${label}`)
				}
			/>
			<ConfirmDialog
				open={dialog === "reopen"}
				onOpenChange={(open) => setDialog(open ? "reopen" : null)}
				title={`Mở lại kỳ ${label}?`}
				description="Xoá tồn cuối kỳ đã chụp; bút toán có ngày trong kỳ lại ghi được. Người có quyền khoá sổ sẽ nhận thông báo."
				confirmLabel="Mở lại kỳ"
				destructive
				reason="optional"
				reasonLabel="Lý do mở lại"
				reasonMaxLength={500}
				onConfirm={(reason) =>
					runAction(() => reopen.mutateAsync(reason), `Đã mở lại kỳ ${label}`)
				}
			/>
		</div>
	);
}

function StatusCard({ detail }: { detail: InventoryPeriodDetail }) {
	const { record } = detail;
	return (
		<Card>
			<CardHeader>
				<CardTitle>Tình trạng</CardTitle>
				{detail.status === "OPEN" &&
					(detail.can_close ? (
						<CardDescription className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
							<CircleCheckIcon className="size-4" />
							Kỳ này khoá sổ được.
						</CardDescription>
					) : (
						detail.close_blocked_reason && (
							<CardDescription className="flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
								<CircleAlertIcon className="size-4 shrink-0" />
								Chưa khoá được: {detail.close_blocked_reason}
							</CardDescription>
						)
					))}
				{detail.status === "CLOSED" && !record && (
					<CardDescription>
						Kỳ trước kỳ khoá sổ đầu tiên: không ghi bút toán vào đây được.
					</CardDescription>
				)}
			</CardHeader>
			{record && (
				<CardContent>
					<dl className="grid gap-4 sm:grid-cols-3">
						<InfoItem label="Khoá sổ">
							{userName(record.closed_by)}
							<div className="text-xs text-muted-foreground">
								{formatDateTime(record.closed_at)}
							</div>
						</InfoItem>
						<InfoItem label="Tồn cuối kỳ đã chụp">
							{record.status === "CLOSED"
								? `${formatNumber(record.balance_count)} dòng (lô × vị trí)`
								: "— (đã xoá khi mở lại)"}
						</InfoItem>
						{record.reopened_by && record.reopened_at && (
							<InfoItem label="Mở lại gần nhất">
								{userName(record.reopened_by)}
								<div className="text-xs text-muted-foreground">
									{formatDateTime(record.reopened_at)}
								</div>
								{record.reopen_reason && (
									<div className="text-xs">Lý do: {record.reopen_reason}</div>
								)}
							</InfoItem>
						)}
					</dl>
				</CardContent>
			)}
		</Card>
	);
}

/** Phiếu kiểm kê bắt đầu đếm trong kỳ, chưa ghi sổ / huỷ → chặn khoá */
function CountingCard({ detail }: { detail: InventoryPeriodDetail }) {
	if (detail.counting_counts.length === 0) return null;
	return (
		<Card>
			<CardHeader>
				<CardTitle>Phiếu kiểm kê đang đếm</CardTitle>
				<CardDescription>
					Chặn khoá sổ: ghi sổ hoặc huỷ các phiếu này trước.
				</CardDescription>
			</CardHeader>
			<CardContent>
				<ul className="space-y-2 text-sm">
					{detail.counting_counts.map((c) => (
						<li key={c.id} className="flex flex-wrap items-center gap-2">
							<DocLink
								doc={{ kind: "COUNT", id: c.id, number: c.count_number }}
							/>
							<span className="text-xs text-muted-foreground">
								bắt đầu đếm {formatDateTime(c.started_at)}
							</span>
						</li>
					))}
				</ul>
			</CardContent>
		</Card>
	);
}

/** Phiếu nháp có ngày chứng từ trong kỳ (cảnh báo, không chặn) */
function DraftsCard({ detail }: { detail: InventoryPeriodDetail }) {
	if (detail.draft_document_count === 0) return null;
	const hidden = detail.draft_document_count - detail.draft_documents.length;
	return (
		<Card>
			<CardHeader>
				<CardTitle>
					Phiếu nháp trong kỳ ({formatNumber(detail.draft_document_count)})
				</CardTitle>
				<CardDescription>
					Không chặn khoá sổ, nhưng sau khi khoá thì phải đổi ngày chứng từ sang
					kỳ sau mới ghi sổ được.
				</CardDescription>
			</CardHeader>
			<CardContent>
				<div className="overflow-hidden rounded-2xl border">
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>Loại</TableHead>
								<TableHead>Số phiếu</TableHead>
								<TableHead>Ngày chứng từ</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{detail.draft_documents.map((d) => (
								<TableRow key={`${d.kind}:${d.id}`}>
									<TableCell>{stockDocKindLabels[d.kind]}</TableCell>
									<TableCell className="text-sm">
										<DocLink doc={d} showKind={false} />
									</TableCell>
									<TableCell>{formatDate(d.doc_date)}</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
				</div>
				{hidden > 0 && (
					<p className="mt-2 text-xs text-muted-foreground">
						… và {formatNumber(hidden)} phiếu khác (chỉ hiện 100 phiếu đầu).
					</p>
				)}
			</CardContent>
		</Card>
	);
}

function EventsCard({ detail }: { detail: InventoryPeriodDetail }) {
	if (detail.events.length === 0) return null;
	return (
		<HistoryCard title="Lịch sử khoá / mở lại">
			<Timeline>
				{[...detail.events]
					.sort((a, b) => b.created_at.localeCompare(a.created_at))
					.map((e) => (
						<TimelineItem
							key={e.id}
							title={
								e.action === "CLOSE" ? (
									<EventBadge label="Khoá sổ" tone="info" />
								) : (
									<EventBadge label="Mở lại" tone="warning" />
								)
							}
							by={e.created_by}
							at={e.created_at}
							note={e.reason}
							notePrefix="Lý do: "
						/>
					))}
			</Timeline>
		</HistoryCard>
	);
}
