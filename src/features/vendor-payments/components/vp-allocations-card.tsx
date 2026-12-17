import { PencilIcon, PlusIcon } from "lucide-react";
import type { VendorPaymentDetail } from "#/api/vendor-payment-api";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { usePermission } from "#/features/auth/permissions";
import { useDialogState } from "#/hooks/use-dialog-state";
import { dec } from "#/lib/decimal";
import { formatDate, formatMoney } from "#/lib/format";
import { AllocationDialog } from "./allocation-dialog";
import { InvoiceLink } from "./invoice-link";

export function VpAllocationsCard({
	payment,
	dirty,
}: {
	payment: VendorPaymentDetail;
	dirty: boolean;
}) {
	const canUpdate = usePermission("VENDOR_PAYMENT_UPDATE");
	const dialog = useDialogState<never>();
	const { currency, allocations } = payment;
	const hasAdvance = dec.sign(payment.unallocated_amount) > 0;
	const isDraft = payment.status === "DRAFT";
	const adding = payment.status === "POSTED" && hasAdvance;
	const blocked =
		isDraft && dirty ? "Lưu thông tin phiếu chi trước khi phân bổ" : undefined;

	return (
		<Card>
			<CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
				<div className="space-y-1.5">
					<CardTitle>Trả cho hoá đơn</CardTitle>
					<CardDescription>
						Đã phân bổ {formatMoney(payment.allocated_amount, currency)}
						{hasAdvance &&
							` · trả trước ${formatMoney(payment.unallocated_amount, currency)}`}
						{payment.status === "CANCELLED" &&
							" · phiếu đã huỷ nên không còn trừ vào công nợ"}
					</CardDescription>
				</div>
				{canUpdate && (isDraft || adding) && (
					<Button
						variant="outline"
						disabled={!!blocked}
						title={blocked}
						onClick={dialog.openCreate}
					>
						{adding ? <PlusIcon /> : <PencilIcon />}
						{adding ? "Phân bổ thêm" : "Sửa phân bổ"}
					</Button>
				)}
			</CardHeader>
			<CardContent>
				{allocations.length === 0 ? (
					<p className="text-sm text-muted-foreground">
						Chưa phân bổ vào hoá đơn nào, toàn bộ là tiền trả trước.
					</p>
				) : (
					<ul className="divide-y rounded-2xl border">
						{allocations.map((a) => (
							<li
								key={a.id}
								className="grid gap-x-4 gap-y-1 px-3 py-3 text-sm sm:grid-cols-[minmax(0,1fr)_auto]"
							>
								<div className="min-w-0">
									<div className="break-words">
										<InvoiceLink invoice={a.invoice} />{" "}
										<span className="text-xs text-muted-foreground">
											HĐ {a.invoice.number} ngày{" "}
											{formatDate(a.invoice.invoice_date)}
										</span>
									</div>
									<div className="text-xs text-muted-foreground">
										Hạn trả {formatDate(a.invoice.due_date)} · tổng{" "}
										{formatMoney(a.invoice_total, currency)} · còn nợ{" "}
										{formatMoney(a.invoice_outstanding, currency)}
									</div>
								</div>
								<div className="font-medium tabular-nums sm:text-right">
									{formatMoney(a.amount, currency)}
								</div>
							</li>
						))}
					</ul>
				)}
			</CardContent>
			{dialog.key > 0 && (
				<AllocationDialog
					key={dialog.key}
					payment={payment}
					open={dialog.open}
					onOpenChange={dialog.onOpenChange}
				/>
			)}
		</Card>
	);
}
