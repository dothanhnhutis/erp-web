import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeader } from "#/components/common/page-header";
import { StatusBadge } from "#/components/common/status-badge";
import { requirePermission } from "#/features/auth/guards";
import { usePermission } from "#/features/auth/permissions";
import { ReturnActions } from "#/features/customer-returns/components/return-actions";
import { ReturnHeaderForm } from "#/features/customer-returns/components/return-header-form";
import { ReturnLinesCard } from "#/features/customer-returns/components/return-lines-card";
import { ReturnQcCard } from "#/features/customer-returns/components/return-qc-card";
import { returnDetailQueryOptions } from "#/features/customer-returns/queries";
import { CustomerLink } from "#/features/customers/components/customer-link";
import { SoLink } from "#/features/sales-orders/components/so-link";
import { DocAuditCard } from "#/features/stock-docs/components/doc-audit-card";
import { stockDocStatusMap } from "#/features/stock-docs/constants";
import { formatDateTime } from "#/lib/format";

export const Route = createFileRoute(
	"/_adminLayout/customer-returns/$returnId",
)({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "CUSTOMER_RETURN_VIEW"),
	loader: ({ context, params }) =>
		context.queryClient.ensureQueryData(
			returnDetailQueryOptions(params.returnId),
		),
	component: CustomerReturnDetailPage,
});

function CustomerReturnDetailPage() {
	const { returnId } = Route.useParams();
	const { data: ret } = useSuspenseQuery(returnDetailQueryOptions(returnId));
	const canViewIssue = usePermission("STOCK_ISSUE_VIEW");
	const [dirty, setDirty] = useState(false);

	return (
		<div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6">
			<PageHeader
				crumb={ret.return_number}
				back={{ to: "/customer-returns", label: "Khách trả hàng" }}
				title={
					<span className="flex flex-wrap items-center gap-3">
						<span className="font-mono">{ret.return_number}</span>
						<StatusBadge status={ret.status} map={stockDocStatusMap} />
					</span>
				}
				description={
					<span>
						<CustomerLink customer={ret.customer} showCode={false} /> · phiếu
						xuất{" "}
						{canViewIssue ? (
							<Link
								to="/stock-issues/$issueId"
								params={{ issueId: ret.issue.id }}
								className="font-mono underline-offset-4 hover:underline"
							>
								{ret.issue.issue_number}
							</Link>
						) : (
							<span className="font-mono">{ret.issue.issue_number}</span>
						)}
						{ret.sales_order && (
							<>
								{" "}
								· đơn <SoLink order={ret.sales_order} />
							</>
						)}{" "}
						· {formatDateTime(ret.returned_at)}
					</span>
				}
				actions={<ReturnActions ret={ret} dirty={dirty} />}
			/>

			<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
				<div className="min-w-0 space-y-6">
					<ReturnQcCard ret={ret} />
					<ReturnLinesCard ret={ret} />
					<ReturnHeaderForm key={ret.id} ret={ret} onDirtyChange={setDirty} />
				</div>
				<div className="space-y-6">
					<DocAuditCard doc={ret} createdBy={ret.created_by} />
				</div>
			</div>
		</div>
	);
}
