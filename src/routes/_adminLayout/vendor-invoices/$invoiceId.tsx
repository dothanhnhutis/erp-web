import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import globalServices from "#/api/global";
import { AttachmentCard } from "#/components/common/attachment-card";
import { PartySummary } from "#/components/common/code-name";
import { PageHeader } from "#/components/common/page-header";
import { StatusBadge } from "#/components/common/status-badge";
import { buttonVariants } from "#/components/ui/button";
import { requirePermission } from "#/features/auth/guards";
import { usePermission } from "#/features/auth/permissions";
import {
	INVOICE_FILE_MAX_BYTES,
	INVOICE_FILE_TYPES,
} from "#/features/goods-receipts/constants";
import { ViActions } from "#/features/vendor-invoices/components/vi-actions";
import { ViAuditCard } from "#/features/vendor-invoices/components/vi-audit-card";
import { ViHeaderForm } from "#/features/vendor-invoices/components/vi-header-form";
import { ViLinesCard } from "#/features/vendor-invoices/components/vi-lines-card";
import { ViMatchCard } from "#/features/vendor-invoices/components/vi-match-card";
import { ViXmlCheck } from "#/features/vendor-invoices/components/vi-xml-check";
import {
	INVOICE_XML_MAX_BYTES,
	INVOICE_XML_TYPES,
	invoiceStatusMap,
	matchStatusMap,
} from "#/features/vendor-invoices/constants";
import { useVendorInvoiceMutations } from "#/features/vendor-invoices/hooks";
import {
	viDetailQueryOptions,
	viMatchQueryOptions,
} from "#/features/vendor-invoices/queries";
import { InvoicePaymentsCard } from "#/features/vendor-payments/components/invoice-payments-card";
import { formatDate, formatMoney } from "#/lib/format";

export const Route = createFileRoute(
	"/_adminLayout/vendor-invoices/$invoiceId",
)({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "VENDOR_INVOICE_VIEW"),
	loader: ({ context, params }) =>
		context.queryClient.ensureQueryData(viDetailQueryOptions(params.invoiceId)),
	component: VendorInvoiceDetailPage,
});

function VendorInvoiceDetailPage() {
	const { invoiceId } = Route.useParams();
	const navigate = useNavigate();
	const { data: invoice } = useSuspenseQuery(viDetailQueryOptions(invoiceId));
	const match = useQuery(viMatchQueryOptions(invoice.id, invoice.updated_at));
	const canEdit = usePermission("VENDOR_INVOICE_UPDATE");
	const canViewCost = usePermission("STOCK_VIEW");
	const canViewPayments = usePermission("VENDOR_PAYMENT_VIEW");
	const { uploadInvoiceFile, removeInvoiceFile, uploadXmlFile, removeXmlFile } =
		useVendorInvoiceMutations(invoice.id);
	const fileLocked =
		invoice.status === "CANCELLED" ? "Hoá đơn đã huỷ" : undefined;
	const invoiceNo = invoice.series
		? `${invoice.series} · ${invoice.number}`
		: invoice.number;

	return (
		<div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6">
			<PageHeader
				crumb={invoice.invoice_number}
				back={{ to: "/vendor-invoices", label: "Hoá đơn NCC" }}
				title={
					<span className="flex flex-wrap items-center gap-3">
						<span className="font-mono">{invoice.invoice_number}</span>
						<StatusBadge status={invoice.status} map={invoiceStatusMap} />
						{invoice.match_status && invoice.status !== "DRAFT" && (
							<StatusBadge status={invoice.match_status} map={matchStatusMap} />
						)}
					</span>
				}
				description={
					<PartySummary name={invoice.vendor.name} code={invoice.vendor.code}>
						HĐ <span className="font-mono">{invoiceNo}</span> ngày{" "}
						{formatDate(invoice.invoice_date)} ·{" "}
						<span className="font-medium text-foreground">
							{formatMoney(invoice.total_amount, invoice.currency)}
						</span>
					</PartySummary>
				}
				actions={
					<ViActions
						invoice={invoice}
						match={match.data}
						onDeleted={() =>
							navigate({ to: "/vendor-invoices", replace: true })
						}
					/>
				}
			/>

			{invoice.status === "DRAFT" && invoice.reject_reason && (
				<div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
					Hoá đơn bị trả lại: {invoice.reject_reason}
				</div>
			)}
			{invoice.status === "POSTED" && canViewCost && (
				<div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm">
					<span>Giá vốn các lô đã được điều chỉnh theo hoá đơn này.</span>
					<Link
						to="/cost-adjustments"
						search={{ invoice_id: invoice.id }}
						className={buttonVariants({ variant: "outline", size: "sm" })}
					>
						Xem điều chỉnh giá vốn
					</Link>
				</div>
			)}

			<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
				<div className="min-w-0 space-y-6">
					<ViXmlCheck invoice={invoice} />
					<ViLinesCard invoice={invoice} />
					<ViMatchCard match={match} />
					<ViHeaderForm key={invoice.updated_at} invoice={invoice} />
				</div>
				<div className="space-y-6">
					{canViewPayments &&
						(invoice.status === "POSTED" || invoice.status === "CANCELLED") && (
							<InvoicePaymentsCard invoice={invoice} />
						)}
					<AttachmentCard
						title="File hoá đơn (PDF / ảnh)"
						description="Bản PDF hoặc ảnh hoá đơn (PDF, JPG, PNG, WebP, tối đa 20 MB)."
						file={invoice.invoice_file}
						accept={INVOICE_FILE_TYPES}
						acceptLabel="PDF, JPG, PNG, WebP"
						maxBytes={INVOICE_FILE_MAX_BYTES}
						canEdit={canEdit}
						disabledReason={fileLocked}
						onUpload={(file) => uploadInvoiceFile.mutateAsync(file)}
						onDownload={() =>
							globalServices.vendorInvoice.downloadInvoiceFile(invoice.id)
						}
						onRemove={() => removeInvoiceFile.mutateAsync()}
						removeTitle="Gỡ file hoá đơn?"
					/>
					<AttachmentCard
						title="File XML hoá đơn điện tử"
						description="File XML gốc của hoá đơn điện tử (tối đa 5 MB)."
						file={invoice.xml_file}
						accept={INVOICE_XML_TYPES}
						acceptLabel="XML"
						maxBytes={INVOICE_XML_MAX_BYTES}
						canEdit={canEdit}
						disabledReason={fileLocked}
						onUpload={(file) => uploadXmlFile.mutateAsync(file)}
						onDownload={() =>
							globalServices.vendorInvoice.downloadXmlFile(invoice.id)
						}
						onRemove={() => removeXmlFile.mutateAsync()}
						removeTitle="Gỡ file XML?"
					/>
					<ViAuditCard invoice={invoice} />
				</div>
			</div>
		</div>
	);
}
