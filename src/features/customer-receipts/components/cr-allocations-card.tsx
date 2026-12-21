import { PencilIcon, PlusIcon } from "lucide-react";
import type { CustomerReceiptDetail } from "#/api/customer-receipt-api";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { usePermission } from "#/features/auth/permissions";
import {
	CiLink,
	DocNoText,
} from "#/features/customer-invoices/components/ci-link";
import { useDialogState } from "#/hooks/use-dialog-state";
import { dec } from "#/lib/decimal";
import { formatDate, formatMoney } from "#/lib/format";
import { AllocationDialog } from "./allocation-dialog";

export function CrAllocationsCard({
	receipt,
	dirty,
}: {
	receipt: CustomerReceiptDetail;
	dirty: boolean;
}) {
	const canUpdate = usePermission("CUSTOMER_RECEIPT_UPDATE");
	const dialog = useDialogState<never>();
	const { currency, allocations } = receipt;
	const hasAdvance = dec.sign(receipt.unallocated_amount) > 0;
	const isDraft = receipt.status === "DRAFT";
	const adding = receipt.status === "POSTED" && hasAdvance;
	const blocked =
		isDraft && dirty ? "Lưu thông tin phiếu thu trước khi phân bổ" : undefined;

	return (
		<Card>
			<CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
				<div className="space-y-1.5">
					<CardTitle>Thu cho chứng từ</CardTitle>
					<CardDescription>
						Đã phân bổ {formatMoney(receipt.allocated_amount, currency)}
						{hasAdvance &&
							` · khách trả trước ${formatMoney(receipt.unallocated_amount, currency)}`}
						{receipt.status === "CANCELLED" &&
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
						Chưa phân bổ vào chứng từ nào, toàn bộ là tiền khách trả trước.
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
										<CiLink invoice={a.invoice} /> <DocNoText doc={a.invoice} />
									</div>
									<div className="text-xs text-muted-foreground">
										Hạn thanh toán {formatDate(a.invoice.due_date)} · tổng{" "}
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
					receipt={receipt}
					open={dialog.open}
					onOpenChange={dialog.onOpenChange}
				/>
			)}
		</Card>
	);
}
