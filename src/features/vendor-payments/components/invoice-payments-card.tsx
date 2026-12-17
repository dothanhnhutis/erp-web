import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import type { VendorInvoice } from "#/api/vendor-invoice-api";
import { LoadError } from "#/components/common/load-error";
import { StatusBadge } from "#/components/common/status-badge";
import { buttonVariants } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { Skeleton } from "#/components/ui/skeleton";
import { usePermission } from "#/features/auth/permissions";
import { dec } from "#/lib/decimal";
import { formatDate, formatMoney } from "#/lib/format";
import {
	invoicePaymentStatusMap,
	paymentMethodLabels,
	paymentStatusMap,
} from "../constants";
import { invoicePaymentsQueryOptions } from "../queries";
import { DueText } from "./due-text";

export function InvoicePaymentsCard({ invoice }: { invoice: VendorInvoice }) {
	const canCreate = usePermission("VENDOR_PAYMENT_CREATE");
	const payments = useQuery(invoicePaymentsQueryOptions(invoice.id));
	const owing =
		invoice.status === "POSTED" && dec.sign(invoice.outstanding_amount) > 0;

	return (
		<Card>
			<CardHeader>
				<CardTitle className="flex flex-wrap items-center gap-2">
					Thanh toán
					{invoice.payment_status && (
						<StatusBadge
							status={invoice.payment_status}
							map={invoicePaymentStatusMap}
						/>
					)}
				</CardTitle>
				{owing && (
					<CardDescription>
						Hạn trả: <DueText due={invoice.due_date} />
					</CardDescription>
				)}
			</CardHeader>
			<CardContent className="space-y-4">
				{invoice.status === "POSTED" && (
					<dl className="grid grid-cols-2 gap-2 text-sm">
						<div>
							<dt className="text-xs text-muted-foreground">Đã trả</dt>
							<dd className="font-medium tabular-nums">
								{formatMoney(invoice.paid_amount, invoice.currency)}
							</dd>
						</div>
						<div>
							<dt className="text-xs text-muted-foreground">Còn nợ</dt>
							<dd className="font-medium tabular-nums">
								{formatMoney(invoice.outstanding_amount, invoice.currency)}
							</dd>
						</div>
					</dl>
				)}
				{payments.isPending ? (
					<Skeleton className="h-12 w-full" />
				) : !payments.data ? (
					<LoadError
						error={payments.error}
						fallback="Không tải được phiếu chi"
						onRetry={() => payments.refetch()}
					/>
				) : payments.data.length === 0 ? (
					<p className="text-sm text-muted-foreground">
						Chưa có phiếu chi nào trả cho hoá đơn này.
					</p>
				) : (
					<ul className="divide-y">
						{payments.data.map((p) => (
							<li
								key={p.payment_id}
								className="flex items-start justify-between gap-3 py-2 text-sm first:pt-0 last:pb-0"
							>
								<div className="min-w-0">
									<Link
										to="/vendor-payments/$paymentId"
										params={{ paymentId: p.payment_id }}
										className="font-mono underline-offset-4 hover:underline"
									>
										{p.payment_number}
									</Link>
									<div className="text-xs text-muted-foreground">
										{formatDate(p.payment_date)} ·{" "}
										{paymentMethodLabels[p.method]}
									</div>
								</div>
								<div className="shrink-0 space-y-1 text-right">
									<div className="tabular-nums">
										{formatMoney(p.amount, invoice.currency)}
									</div>
									<StatusBadge status={p.status} map={paymentStatusMap} />
								</div>
							</li>
						))}
					</ul>
				)}
				{owing && canCreate && (
					<Link
						to="/vendor-payments/new"
						search={{
							vendor_id: invoice.vendor.id,
							currency: invoice.currency,
							invoice_id: invoice.id,
						}}
						className={buttonVariants({ variant: "outline", size: "sm" })}
					>
						Lập phiếu chi
					</Link>
				)}
			</CardContent>
		</Card>
	);
}
