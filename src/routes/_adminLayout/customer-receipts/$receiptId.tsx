import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
	AuditTimelineCard,
	auditEvent,
} from "#/components/common/audit-timeline";
import { PageHeader } from "#/components/common/page-header";
import { StatusBadge } from "#/components/common/status-badge";
import { WarningBox } from "#/components/common/warning-box";
import { requirePermission } from "#/features/auth/guards";
import { CrActions } from "#/features/customer-receipts/components/cr-actions";
import { CrAllocationsCard } from "#/features/customer-receipts/components/cr-allocations-card";
import { CrHeaderForm } from "#/features/customer-receipts/components/cr-header-form";
import { receiptStatusMap } from "#/features/customer-receipts/constants";
import { crDetailQueryOptions } from "#/features/customer-receipts/queries";
import { CustomerLink } from "#/features/customers/components/customer-link";
import { formatDate, formatMoney } from "#/lib/format";

export const Route = createFileRoute(
	"/_adminLayout/customer-receipts/$receiptId",
)({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "CUSTOMER_RECEIPT_VIEW"),
	loader: ({ context, params }) =>
		context.queryClient.ensureQueryData(crDetailQueryOptions(params.receiptId)),
	component: CustomerReceiptDetailPage,
});

function CustomerReceiptDetailPage() {
	const { receiptId } = Route.useParams();
	const { data: receipt } = useSuspenseQuery(crDetailQueryOptions(receiptId));
	const [dirty, setDirty] = useState(false);

	return (
		<div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6">
			<PageHeader
				crumb={receipt.receipt_number}
				back={{ to: "/customer-receipts", label: "Phiếu thu" }}
				title={
					<span className="flex flex-wrap items-center gap-3">
						<span className="font-mono">{receipt.receipt_number}</span>
						<StatusBadge status={receipt.status} map={receiptStatusMap} />
					</span>
				}
				description={
					<span>
						<CustomerLink customer={receipt.customer} /> · ngày{" "}
						{formatDate(receipt.receipt_date)} ·{" "}
						<span className="font-medium text-foreground">
							{formatMoney(receipt.amount, receipt.currency)}
						</span>
					</span>
				}
				actions={<CrActions receipt={receipt} dirty={dirty} />}
			/>

			{receipt.status === "DRAFT" && receipt.reject_reason && (
				<WarningBox>Phiếu thu bị trả lại: {receipt.reject_reason}</WarningBox>
			)}

			<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
				<div className="min-w-0 space-y-6">
					<CrAllocationsCard receipt={receipt} dirty={dirty} />
					<CrHeaderForm
						key={receipt.id}
						receipt={receipt}
						onDirtyChange={setDirty}
					/>
				</div>
				<AuditTimelineCard
					updatedAt={receipt.updated_at}
					events={[
						auditEvent("Lập phiếu", receipt.created_by, receipt.created_at),
						auditEvent(
							"Gửi duyệt",
							receipt.submitted_by,
							receipt.submitted_at,
							{ tone: "warning" },
						),
						auditEvent("Trả lại", receipt.rejected_by, receipt.rejected_at, {
							note: receipt.reject_reason,
							tone: "danger",
						}),
						auditEvent("Duyệt thu", receipt.approved_by, receipt.approved_at, {
							tone: "success",
						}),
						auditEvent(
							"Huỷ phiếu",
							receipt.cancelled_by,
							receipt.cancelled_at,
							{ note: receipt.cancel_reason, tone: "danger" },
						),
					]}
				/>
			</div>
		</div>
	);
}
