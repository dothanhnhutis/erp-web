import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ScaleIcon, Undo2Icon } from "lucide-react";
import { useCallback } from "react";
import * as z from "zod";
import { PageHeader } from "#/components/common/page-header";
import { StatusBadge } from "#/components/common/status-badge";
import { Badge } from "#/components/ui/badge";
import { buttonVariants } from "#/components/ui/button";
import { requirePermission } from "#/features/auth/guards";
import { usePermission } from "#/features/auth/permissions";
import { IssueReturnsCard } from "#/features/customer-returns/components/issue-returns-card";
import { CustomerLink } from "#/features/customers/components/customer-link";
import { productionOrderDetailQueryOptions } from "#/features/production-orders/queries";
import { SoLink } from "#/features/sales-orders/components/so-link";
import { soDetailQueryOptions } from "#/features/sales-orders/queries";
import { useScanRows } from "#/features/scan/rows/use-scan-rows";
import { StockDocActions } from "#/features/stock-docs/components/doc-actions";
import { DocAuditCard } from "#/features/stock-docs/components/doc-audit-card";
import {
	issueTypeLabels,
	stockDocStatusMap,
} from "#/features/stock-docs/constants";
import { DeliveryStatusCard } from "#/features/stock-issues/components/delivery-status-card";
import { IssueHeaderForm } from "#/features/stock-issues/components/issue-header-form";
import { IssueLinesCard } from "#/features/stock-issues/components/issue-lines-card";
import { useIssueMutations } from "#/features/stock-issues/hooks";
import { issueDetailQueryOptions } from "#/features/stock-issues/queries";
import type { ScanRow } from "#/features/stock-issues/scan-rows";
import { getErrorMessage } from "#/lib/form-errors";
import { formatDateTime } from "#/lib/format";
import { idSearchSchema } from "#/lib/list-search";

export const Route = createFileRoute("/_adminLayout/stock-issues/$issueId")({
	validateSearch: z.object({ add_lot: idSearchSchema }),
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_ISSUE_VIEW"),
	loader: ({ context, params }) =>
		context.queryClient.ensureQueryData(
			issueDetailQueryOptions(params.issueId),
		),
	component: StockIssueDetailPage,
});

function StockIssueDetailPage() {
	const { issueId } = Route.useParams();
	const { add_lot } = Route.useSearch();
	const navigate = useNavigate();
	const routeNavigate = Route.useNavigate();
	const { data: issue } = useSuspenseQuery(issueDetailQueryOptions(issueId));
	const scanRows = useScanRows<ScanRow>(
		"issue",
		issue.id,
		issue.status === "DRAFT",
	);
	const canUpdate = usePermission("STOCK_ISSUE_UPDATE");
	const scanPending = canUpdate ? scanRows.rows.length : 0;
	const { post, cancel, remove } = useIssueMutations(issue.id);
	const clearAddLot = useCallback(
		() => routeNavigate({ search: {}, replace: true }),
		[routeNavigate],
	);

	const canViewOrder = usePermission("PRODUCTION_ORDER_VIEW");
	const orderId = issue.production_order?.id;
	const order = useQuery({
		...productionOrderDetailQueryOptions(orderId ?? ""),
		enabled: !!orderId && canViewOrder,
	});
	const canViewSalesOrder = usePermission("SALES_ORDER_VIEW");
	const canReturn = usePermission("CUSTOMER_RETURN_CREATE");
	const canViewReturns = usePermission("CUSTOMER_RETURN_VIEW");
	const salesOrderId = issue.sales_order?.id;
	const salesOrder = useQuery({
		...soDetailQueryOptions(salesOrderId ?? ""),
		enabled: !!salesOrderId && canViewSalesOrder,
	});
	const unweighed = issue.lines.filter((l) => !l.weighed_by).length;
	const unverified = issue.lines.filter(
		(l) => l.weighed_by && !l.verified_by,
	).length;
	const substitutePending = issue.lines.filter(
		(l) => l.substitute && !l.substitute.allowed_by,
	).length;
	const compounding = order.data?.production_type === "COMPOUNDING";
	const weighedDraft =
		issue.status === "DRAFT" &&
		issue.issue_type === "PRODUCTION" &&
		unweighed < issue.lines.length;
	const canWeigh = usePermission("STOCK_ISSUE_WEIGH");
	const weighBlocked = [
		unweighed > 0 && `${unweighed} dòng chưa cân`,
		unverified > 0 && `${unverified} dòng chưa xác nhận cân`,
	]
		.filter(Boolean)
		.join(", ");

	const recipient = issue.production_order ? (
		canViewOrder ? (
			<Link
				to="/production-orders/$orderId"
				params={{ orderId: issue.production_order.id }}
				className="hover:underline"
			>
				lệnh {issue.production_order.order_number}
			</Link>
		) : (
			`lệnh ${issue.production_order.order_number}`
		)
	) : issue.customer ? (
		<>
			<CustomerLink customer={issue.customer} />
			{issue.sales_order && (
				<>
					{" "}
					· đơn <SoLink order={issue.sales_order} />
				</>
			)}
		</>
	) : (
		[issue.vendor?.name, issue.counterparty].filter(Boolean).join(" · ")
	);

	return (
		<div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6">
			<PageHeader
				crumb={issue.issue_number}
				back={{ to: "/stock-issues", label: "Xuất kho" }}
				title={
					<span className="flex flex-wrap items-center gap-3">
						<span className="font-mono">{issue.issue_number}</span>
						<StatusBadge status={issue.status} map={stockDocStatusMap} />
						{issue.status === "DRAFT" && issue.weighing_closed_at && (
							<Badge variant="secondary">Cân xong, chờ ghi sổ</Badge>
						)}
					</span>
				}
				description={
					<span>
						{issueTypeLabels[issue.issue_type]}
						{recipient && <> · {recipient}</>} ·{" "}
						{formatDateTime(issue.issued_at)} · {issue.line_count} dòng
					</span>
				}
				actions={
					<>
						{issue.status === "DRAFT" &&
							compounding &&
							canWeigh &&
							orderId &&
							!issue.weighing_closed_at && (
								<Link
									to="/weighing/$orderId"
									params={{ orderId }}
									className={buttonVariants({ variant: "outline" })}
								>
									<ScaleIcon />
									Cân nguyên liệu
								</Link>
							)}
						{issue.status === "POSTED" && issue.customer && canReturn && (
							<Link
								to="/customer-returns/new"
								search={{ issue_id: issue.id }}
								className={buttonVariants({ variant: "outline" })}
							>
								<Undo2Icon />
								Tạo phiếu khách trả
							</Link>
						)}
						<StockDocActions
							docLabel="phiếu xuất kho"
							number={issue.issue_number}
							status={issue.status}
							postPermission="STOCK_ISSUE_POST"
							deletePermission="STOCK_ISSUE_DELETE"
							postBlockedReason={
								scanPending > 0
									? `Còn ${scanPending} dòng đã quét chưa lưu vào phiếu`
									: issue.lines.length === 0
										? "Phiếu chưa có dòng nào"
										: issue.issue_type === "SALE" && !issue.customer
											? "Chọn khách hàng ở phần thông tin phiếu rồi lưu lại"
											: substitutePending > 0
												? `Còn ${substitutePending} dòng nguyên liệu thay thế chưa được cho dùng`
												: compounding && weighBlocked
													? `Lệnh pha chế: còn ${weighBlocked}`
													: undefined
							}
							postDescription={`Trừ tồn ${issue.lines.length} dòng theo lô / vị trí đã chọn. Lô / vị trí được kiểm lại theo luật xuất hiện tại; thiếu tồn thì không ghi sổ được.`}
							cancelDraft={weighedDraft}
							cancelDescription={
								weighedDraft
									? "Nguyên liệu đã cân trong phiếu được nhả ra cho lệnh khác dùng (coi như còn nguyên trong kho). Lịch sử ai đã cân vẫn giữ lại."
									: "Huỷ phiếu sẽ trả hàng về lại đúng lô và vị trí đã xuất."
							}
							onPost={() => post.mutateAsync()}
							onCancel={(reason) => cancel.mutateAsync(reason)}
							onDelete={() => remove.mutateAsync()}
							onDeleted={() => navigate({ to: "/stock-issues", replace: true })}
						/>
					</>
				}
			/>

			<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
				<div className="min-w-0 space-y-6">
					<IssueLinesCard
						issue={issue}
						order={order.data}
						orderError={
							orderId && !canViewOrder
								? new Error(
										"Không có quyền xem lệnh sản xuất — chọn hàng trực tiếp",
									)
								: order.error
						}
						salesOrder={salesOrder.data}
						salesOrderProblem={
							salesOrderId && !canViewSalesOrder
								? "Không có quyền xem đơn bán nên không thêm được dòng theo đơn"
								: salesOrder.isError
									? getErrorMessage(
											salesOrder.error,
											"Không tải được đơn bán nên chưa thêm được dòng",
										)
									: undefined
						}
						onRetrySalesOrder={
							canViewSalesOrder ? () => void salesOrder.refetch() : undefined
						}
						addLotId={add_lot}
						onAddLotConsumed={clearAddLot}
						scanRows={scanRows}
					/>
					<IssueHeaderForm key={issue.updated_at} issue={issue} />
				</div>
				<div className="space-y-6">
					{issue.issue_type === "SALE" && issue.status === "POSTED" && (
						<DeliveryStatusCard issueId={issue.id} />
					)}
					{issue.issue_type === "SALE" &&
						issue.status === "POSTED" &&
						canViewReturns && <IssueReturnsCard issueId={issue.id} />}
					<DocAuditCard doc={issue} createdBy={issue.created_by} />
				</div>
			</div>
		</div>
	);
}
