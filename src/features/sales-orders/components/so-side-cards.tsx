import { Link } from "@tanstack/react-router";
import type { SalesOrderDetail } from "#/api/sales-order-api";
import {
	AuditTimelineCard,
	auditEvent,
} from "#/components/common/audit-timeline";
import { StatusBadge } from "#/components/common/status-badge";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { usePermission } from "#/features/auth/permissions";
import { stockDocStatusMap } from "#/features/stock-docs/constants";
import { formatDateTime } from "#/lib/format";

export function SoIssuesCard({ so }: { so: SalesOrderDetail }) {
	const canView = usePermission("STOCK_ISSUE_VIEW");
	const canViewReturns = usePermission("CUSTOMER_RETURN_VIEW");
	const delivered = so.issues.some((i) => i.status === "POSTED");
	return (
		<Card>
			<CardHeader>
				<CardTitle>Phiếu xuất kho</CardTitle>
				<CardDescription>Các lần giao hàng theo đơn này.</CardDescription>
			</CardHeader>
			<CardContent className="space-y-3">
				{so.issues.length === 0 ? (
					<p className="text-sm text-muted-foreground">
						Chưa giao hàng lần nào.
					</p>
				) : (
					<ul className="divide-y">
						{so.issues.map((issue) => (
							<li
								key={issue.id}
								className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0"
							>
								<div className="min-w-0">
									{canView ? (
										<Link
											to="/stock-issues/$issueId"
											params={{ issueId: issue.id }}
											className="font-mono text-sm hover:underline"
										>
											{issue.issue_number}
										</Link>
									) : (
										<div className="font-mono text-sm">
											{issue.issue_number}
										</div>
									)}
									<div className="text-xs text-muted-foreground">
										Xuất {formatDateTime(issue.issued_at)}
										{issue.posted_at &&
											` · Ghi sổ ${formatDateTime(issue.posted_at)}`}
									</div>
								</div>
								<StatusBadge status={issue.status} map={stockDocStatusMap} />
							</li>
						))}
					</ul>
				)}
				{delivered && canViewReturns && (
					<Link
						to="/customer-returns"
						search={{ sales_order_id: so.id }}
						className="text-sm underline-offset-4 hover:underline"
					>
						Xem phiếu khách trả của đơn
					</Link>
				)}
			</CardContent>
		</Card>
	);
}

export function SoHistoryCard({ so }: { so: SalesOrderDetail }) {
	return (
		<AuditTimelineCard
			updatedAt={so.updated_at}
			events={[
				auditEvent("Tạo đơn", so.created_by, so.created_at),
				auditEvent("Xác nhận", so.confirmed_by, so.confirmed_at, {
					tone: "success",
				}),
				auditEvent("Đóng đơn", so.closed_by, so.closed_at, {
					note: so.close_reason,
				}),
				auditEvent("Huỷ đơn", so.cancelled_by, so.cancelled_at, {
					note: so.cancel_reason,
					tone: "danger",
				}),
			]}
		/>
	);
}
