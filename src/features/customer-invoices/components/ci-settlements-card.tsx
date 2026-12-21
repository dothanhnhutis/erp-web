import { Link } from "@tanstack/react-router";
import { HandCoinsIcon, ShuffleIcon } from "lucide-react";
import type {
	CustomerInvoiceDetail,
	CustomerSettlement,
} from "#/api/customer-invoice-api";
import { StatusBadge, type StatusMap } from "#/components/common/status-badge";
import { Button, buttonVariants } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { usePermission } from "#/features/auth/permissions";
import { receiptStatusMap } from "#/features/customer-receipts/constants";
import { DueText } from "#/features/vendor-payments/components/due-text";
import { useDialogState } from "#/hooks/use-dialog-state";
import { dec } from "#/lib/decimal";
import { formatDate, formatMoney } from "#/lib/format";
import { ciStatusMap, collectStatusMap } from "../constants";
import { CiLink, DocNoText } from "./ci-link";
import { CiSettleDialog } from "./ci-settle-dialog";

const sourceStatusMap = (s: CustomerSettlement) =>
	(s.source_kind === "RECEIPT"
		? receiptStatusMap
		: ciStatusMap) as StatusMap<string>;

function SourceLink({ settlement: s }: { settlement: CustomerSettlement }) {
	const canViewReceipt = usePermission("CUSTOMER_RECEIPT_VIEW");
	if (s.source_kind === "CREDIT_NOTE")
		return (
			<CiLink invoice={{ id: s.source_id, invoice_number: s.source_number }} />
		);
	return canViewReceipt ? (
		<Link
			to="/customer-receipts/$receiptId"
			params={{ receiptId: s.source_id }}
			className="font-mono underline-offset-4 hover:underline"
		>
			{s.source_number}
		</Link>
	) : (
		<span className="font-mono">{s.source_number}</span>
	);
}

function Amounts({
	rows,
}: {
	rows: { label: string; value: string | null; currency: string }[];
}) {
	return (
		<dl className="grid grid-cols-2 gap-2 text-sm">
			{rows.map((r) => (
				<div key={r.label}>
					<dt className="text-xs text-muted-foreground">{r.label}</dt>
					<dd className="font-medium tabular-nums">
						{formatMoney(r.value, r.currency)}
					</dd>
				</div>
			))}
		</dl>
	);
}

export function CiSettlementsCard({
	invoice,
}: {
	invoice: CustomerInvoiceDetail;
}) {
	if (invoice.kind === "CREDIT_NOTE")
		return <CreditApplyCard invoice={invoice} />;
	if (invoice.status === "DRAFT") return null;
	return <CollectCard invoice={invoice} />;
}

function CollectCard({ invoice }: { invoice: CustomerInvoiceDetail }) {
	const canCreate = usePermission("CUSTOMER_RECEIPT_CREATE");
	const posted = invoice.status === "POSTED";
	const owing = posted && dec.sign(invoice.outstanding_amount) > 0;
	const { currency, settlements } = invoice;

	return (
		<Card>
			<CardHeader>
				<CardTitle className="flex flex-wrap items-center gap-2">
					Thu tiền
					{invoice.payment_status && (
						<StatusBadge
							status={invoice.payment_status}
							map={collectStatusMap}
						/>
					)}
				</CardTitle>
				{owing && (
					<CardDescription>
						Hạn thanh toán: <DueText due={invoice.due_date} />
					</CardDescription>
				)}
			</CardHeader>
			<CardContent className="space-y-4">
				{posted && (
					<Amounts
						rows={[
							{ label: "Đã thu", value: invoice.paid_amount, currency },
							{
								label: "Còn nợ",
								value: invoice.outstanding_amount,
								currency,
							},
						]}
					/>
				)}
				{settlements.length === 0 ? (
					<p className="text-sm text-muted-foreground">
						Chưa có phiếu thu hay điều chỉnh giảm nào trừ vào chứng từ này.
					</p>
				) : (
					<ul className="divide-y">
						{settlements.map((s) => (
							<li
								key={s.id}
								className="flex items-start justify-between gap-3 py-2 text-sm first:pt-0 last:pb-0"
							>
								<div className="min-w-0">
									<SourceLink settlement={s} />
									<div className="text-xs text-muted-foreground">
										{s.source_kind === "RECEIPT"
											? "Phiếu thu"
											: "Điều chỉnh giảm"}{" "}
										· {formatDate(s.source_date)}
									</div>
								</div>
								<div className="shrink-0 space-y-1 text-right">
									<div className="tabular-nums">
										{formatMoney(s.amount, currency)}
									</div>
									<StatusBadge
										status={s.source_status}
										map={sourceStatusMap(s)}
									/>
								</div>
							</li>
						))}
					</ul>
				)}
				{owing && canCreate && (
					<Link
						to="/customer-receipts/new"
						search={{
							customer_id: invoice.customer.id,
							currency,
							invoice_id: invoice.id,
						}}
						className={buttonVariants({ variant: "outline", size: "sm" })}
					>
						<HandCoinsIcon />
						Lập phiếu thu
					</Link>
				)}
			</CardContent>
		</Card>
	);
}

function CreditApplyCard({ invoice }: { invoice: CustomerInvoiceDetail }) {
	const canPost = usePermission("CUSTOMER_INVOICE_POST");
	const dialog = useDialogState<never>();
	const posted = invoice.status === "POSTED";
	const left = invoice.unapplied_amount ?? "0";
	const { currency, settlements } = invoice;

	return (
		<Card>
			<CardHeader>
				<CardTitle>Cấn trừ công nợ</CardTitle>
				<CardDescription>
					{posted
						? dec.sign(left) > 0
							? "Phần còn dư là khách trả trước, cấn trừ được vào chứng từ nợ khác của khách."
							: "Đã cấn trừ hết."
						: invoice.status === "DRAFT"
							? "Khi ghi sổ, số tiền tự cấn trừ vào hoá đơn gốc trong phạm vi còn nợ."
							: "Chứng từ đã huỷ, các khoản cấn trừ đã được gỡ."}
				</CardDescription>
			</CardHeader>
			<CardContent className="space-y-4">
				{posted && (
					<Amounts
						rows={[
							{
								label: "Đã cấn trừ",
								value: invoice.applied_amount,
								currency,
							},
							{ label: "Còn dư", value: left, currency },
						]}
					/>
				)}
				{settlements.length > 0 && (
					<ul className="divide-y">
						{settlements.map((s) => (
							<li
								key={s.id}
								className="flex items-start justify-between gap-3 py-2 text-sm first:pt-0 last:pb-0"
							>
								<div className="min-w-0">
									<CiLink invoice={s.target} />
									<div>
										<DocNoText doc={s.target} />
									</div>
								</div>
								<div className="shrink-0 tabular-nums">
									{formatMoney(s.amount, currency)}
								</div>
							</li>
						))}
					</ul>
				)}
				{posted && canPost && dec.sign(left) > 0 && (
					<Button variant="outline" size="sm" onClick={dialog.openCreate}>
						<ShuffleIcon />
						Cấn trừ phần dư
					</Button>
				)}
			</CardContent>
			{dialog.key > 0 && (
				<CiSettleDialog
					key={dialog.key}
					invoice={invoice}
					open={dialog.open}
					onOpenChange={dialog.onOpenChange}
				/>
			)}
		</Card>
	);
}
