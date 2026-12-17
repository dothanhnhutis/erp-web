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
import { VpActions } from "#/features/vendor-payments/components/vp-actions";
import { VpAllocationsCard } from "#/features/vendor-payments/components/vp-allocations-card";
import { VpHeaderForm } from "#/features/vendor-payments/components/vp-header-form";
import { paymentStatusMap } from "#/features/vendor-payments/constants";
import { vpDetailQueryOptions } from "#/features/vendor-payments/queries";
import { formatDate, formatMoney } from "#/lib/format";

export const Route = createFileRoute(
	"/_adminLayout/vendor-payments/$paymentId",
)({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "VENDOR_PAYMENT_VIEW"),
	loader: ({ context, params }) =>
		context.queryClient.ensureQueryData(vpDetailQueryOptions(params.paymentId)),
	component: VendorPaymentDetailPage,
});

function VendorPaymentDetailPage() {
	const { paymentId } = Route.useParams();
	const { data: payment } = useSuspenseQuery(vpDetailQueryOptions(paymentId));
	const [dirty, setDirty] = useState(false);

	return (
		<div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6">
			<PageHeader
				crumb={payment.payment_number}
				back={{ to: "/vendor-payments", label: "Phiếu chi NCC" }}
				title={
					<span className="flex flex-wrap items-center gap-3">
						<span className="font-mono">{payment.payment_number}</span>
						<StatusBadge status={payment.status} map={paymentStatusMap} />
					</span>
				}
				description={
					<span>
						{payment.vendor.code} — {payment.vendor.name} · ngày{" "}
						{formatDate(payment.payment_date)} ·{" "}
						<span className="font-medium text-foreground">
							{formatMoney(payment.amount, payment.currency)}
						</span>
					</span>
				}
				actions={<VpActions payment={payment} dirty={dirty} />}
			/>

			{payment.status === "DRAFT" && payment.reject_reason && (
				<WarningBox>Phiếu chi bị trả lại: {payment.reject_reason}</WarningBox>
			)}

			<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
				<div className="min-w-0 space-y-6">
					<VpAllocationsCard payment={payment} dirty={dirty} />
					<VpHeaderForm
						key={payment.id}
						payment={payment}
						onDirtyChange={setDirty}
					/>
				</div>
				<AuditTimelineCard
					updatedAt={payment.updated_at}
					events={[
						auditEvent("Lập phiếu", payment.created_by, payment.created_at),
						auditEvent(
							"Gửi duyệt",
							payment.submitted_by,
							payment.submitted_at,
							{
								tone: "warning",
							},
						),
						auditEvent("Trả lại", payment.rejected_by, payment.rejected_at, {
							note: payment.reject_reason,
							tone: "danger",
						}),
						auditEvent("Duyệt chi", payment.approved_by, payment.approved_at, {
							tone: "success",
						}),
						auditEvent(
							"Huỷ phiếu",
							payment.cancelled_by,
							payment.cancelled_at,
							{
								note: payment.cancel_reason,
								tone: "danger",
							},
						),
					]}
				/>
			</div>
		</div>
	);
}
