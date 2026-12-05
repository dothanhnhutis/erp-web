import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { LockIcon } from "lucide-react";
import { auditEvent } from "#/components/common/audit-timeline";
import { PageHeader } from "#/components/common/page-header";
import { StatusBadge } from "#/components/common/status-badge";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { requirePermission } from "#/features/auth/guards";
import { CountActions } from "#/features/stock-counts/components/count-actions";
import { CountHeaderForm } from "#/features/stock-counts/components/count-header-form";
import { CountLinesCard } from "#/features/stock-counts/components/count-lines-card";
import { countDetailQueryOptions } from "#/features/stock-counts/queries";
import { countScope } from "#/features/stock-counts/scope";
import { DocAuditCard } from "#/features/stock-docs/components/doc-audit-card";
import { countStatusMap } from "#/features/stock-docs/constants";

export const Route = createFileRoute("/_adminLayout/stock-counts/$countId")({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_COUNT_VIEW"),
	loader: ({ context, params }) =>
		context.queryClient.ensureQueryData(
			countDetailQueryOptions(params.countId),
		),
	component: StockCountDetailPage,
});

function StockCountDetailPage() {
	const { countId } = Route.useParams();
	const navigate = useNavigate();
	const { data: count } = useSuspenseQuery(countDetailQueryOptions(countId));

	return (
		<div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6">
			<PageHeader
				crumb={count.count_number}
				back={{ to: "/stock-counts", label: "Kiểm kê" }}
				title={
					<span className="flex flex-wrap items-center gap-3">
						<span className="font-mono">{count.count_number}</span>
						<StatusBadge status={count.status} map={countStatusMap} />
					</span>
				}
				description={`Phạm vi ${countScope(count)}${count.status === "DRAFT" ? "" : ` · đã đếm ${count.counted_line_count}/${count.line_count} dòng`}`}
				actions={
					<CountActions
						count={count}
						onDeleted={() => navigate({ to: "/stock-counts", replace: true })}
					/>
				}
			/>

			<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
				<div className="min-w-0 space-y-6">
					{count.status === "DRAFT" ? (
						<Card>
							<CardHeader>
								<CardTitle>Chưa bắt đầu đếm</CardTitle>
								<CardDescription>
									Bấm “Bắt đầu đếm” khi đã sẵn sàng tại kho: hệ thống chụp tồn
									sổ của mọi lô trong phạm vi thành danh sách đếm và khoá các vị
									trí (không nhập / xuất / chuyển được) cho tới khi ghi sổ hoặc
									huỷ phiếu.
								</CardDescription>
							</CardHeader>
						</Card>
					) : (
						<CountLinesCard count={count} />
					)}
					{count.status === "COUNTING" && (
						<Card>
							<CardContent className="flex items-start gap-3 text-sm text-muted-foreground">
								<LockIcon className="mt-0.5 size-4 shrink-0" />
								Các vị trí trong phạm vi đang bị khoá. Ghi sổ (khi đã đếm đủ)
								hoặc huỷ phiếu để mở khoá.
							</CardContent>
						</Card>
					)}
					{/* key: nạp lại form khi phiếu đổi */}
					<CountHeaderForm key={count.updated_at} count={count} />
				</div>
				<div className="space-y-6">
					<DocAuditCard
						doc={count}
						createdBy={count.created_by}
						extraEvents={[
							auditEvent("Bắt đầu đếm", count.started_by, count.started_at, {
								tone: "info",
							}),
						]}
					/>
				</div>
			</div>
		</div>
	);
}
