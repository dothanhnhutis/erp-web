import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import {
	AuditTimelineCard,
	auditEvent,
} from "#/components/common/audit-timeline";
import { PartySummary } from "#/components/common/code-name";
import { InfoCard } from "#/components/common/info-list";
import { PageHeader } from "#/components/common/page-header";
import { StatusBadge } from "#/components/common/status-badge";
import { requirePermission } from "#/features/auth/guards";
import { CiActions } from "#/features/customer-invoices/components/ci-actions";
import { CiHeaderForm } from "#/features/customer-invoices/components/ci-header-form";
import { CiLinesCard } from "#/features/customer-invoices/components/ci-lines-card";
import {
	CiLink,
	DocNoText,
} from "#/features/customer-invoices/components/ci-link";
import { CiSettlementsCard } from "#/features/customer-invoices/components/ci-settlements-card";
import {
	ciStatusMap,
	invoiceNo,
	kindMap,
} from "#/features/customer-invoices/constants";
import { ciDetailQueryOptions } from "#/features/customer-invoices/queries";
import { CustomerLink } from "#/features/customers/components/customer-link";
import { formatDate, formatMoney } from "#/lib/format";

export const Route = createFileRoute(
	"/_adminLayout/customer-invoices/$invoiceId",
)({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "CUSTOMER_INVOICE_VIEW"),
	loader: ({ context, params }) =>
		context.queryClient.ensureQueryData(ciDetailQueryOptions(params.invoiceId)),
	component: CustomerInvoiceDetailPage,
});

function CustomerInvoiceDetailPage() {
	const { invoiceId } = Route.useParams();
	const navigate = useNavigate();
	const { data: invoice } = useSuspenseQuery(ciDetailQueryOptions(invoiceId));
	const [dirty, setDirty] = useState(false);
	const no = invoiceNo(invoice);
	const opening = invoice.kind === "OPENING";
	const original = invoice.original_invoice;

	return (
		<div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6">
			<PageHeader
				crumb={invoice.invoice_number}
				back={{ to: "/customer-invoices", label: "Hoá đơn bán" }}
				title={
					<span className="flex flex-wrap items-center gap-3">
						<span className="font-mono">{invoice.invoice_number}</span>
						<StatusBadge status={invoice.kind} map={kindMap} />
						<StatusBadge status={invoice.status} map={ciStatusMap} />
					</span>
				}
				description={
					<PartySummary
						name={<CustomerLink customer={invoice.customer} />}
						code={invoice.customer.code}
					>
						{no && (
							<>
								HĐ <span className="font-mono">{no}</span> ·{" "}
							</>
						)}
						ngày {formatDate(invoice.invoice_date)} ·{" "}
						<span className="font-medium text-foreground">
							{formatMoney(invoice.total_amount, invoice.currency)}
						</span>
					</PartySummary>
				}
				actions={
					<CiActions
						invoice={invoice}
						dirty={dirty}
						onDeleted={() =>
							navigate({ to: "/customer-invoices", replace: true })
						}
					/>
				}
			/>

			{original && (
				<div className="flex flex-wrap items-center gap-x-2 rounded-2xl border px-4 py-3 text-sm">
					Điều chỉnh giảm cho hoá đơn <CiLink invoice={original} />
					<DocNoText doc={{ ...original, kind: "INVOICE" }} />
				</div>
			)}

			<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
				<div className="min-w-0 space-y-6">
					{opening ? (
						<InfoCard
							title="Số tiền nợ"
							items={[
								{
									label: "Số tiền",
									value: formatMoney(invoice.total_amount, invoice.currency),
								},
								invoice.currency !== "VND" && {
									label: "Quy đổi VND",
									value: formatMoney(invoice.total_amount_vnd, "VND"),
								},
							]}
						/>
					) : (
						<CiLinesCard invoice={invoice} />
					)}
					<CiHeaderForm
						key={invoice.id}
						invoice={invoice}
						onDirtyChange={setDirty}
					/>
				</div>
				<div className="space-y-6">
					<CiSettlementsCard invoice={invoice} />
					<AuditTimelineCard
						updatedAt={invoice.updated_at}
						events={[
							auditEvent(
								"Lập chứng từ",
								invoice.created_by,
								invoice.created_at,
							),
							auditEvent("Ghi sổ", invoice.posted_by, invoice.posted_at, {
								tone: "success",
							}),
							auditEvent(
								"Huỷ chứng từ",
								invoice.cancelled_by,
								invoice.cancelled_at,
								{ note: invoice.cancel_reason, tone: "danger" },
							),
						]}
					/>
				</div>
			</div>
		</div>
	);
}
