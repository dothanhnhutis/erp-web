import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { FilePlusIcon } from "lucide-react";
import type { GoodsReceiptDetail } from "#/api/goods-receipt-api";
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
import { getErrorMessage } from "#/lib/form-errors";
import { formatDate, formatMoney } from "#/lib/format";
import { invoiceStatusMap } from "../constants";
import { viListQueryOptions } from "../queries";

/**
 * Hoá đơn NCC có dòng thuộc phiếu nhập (chỉ phiếu theo PO). Phiếu đã ghi sổ → nút lập hoá đơn
 * điền sẵn phần chưa lập hoá đơn.
 */
export function GrInvoicesCard({ gr }: { gr: GoodsReceiptDetail }) {
	const canView = usePermission("VENDOR_INVOICE_VIEW");
	const canCreate = usePermission("VENDOR_INVOICE_CREATE");
	const invoices = useQuery({
		...viListQueryOptions({ gr_id: gr.id, page_size: 20 }),
		enabled: canView,
	});

	if (!canView || gr.source_type !== "PURCHASE_ORDER" || !gr.vendor)
		return null;
	const vendorId = gr.vendor.id;

	return (
		<Card>
			<CardHeader>
				<CardTitle>Hoá đơn NCC</CardTitle>
				<CardDescription>
					Hoá đơn đã ghi sổ điều chỉnh giá vốn các lô của phiếu theo giá thực
					tế.
				</CardDescription>
			</CardHeader>
			<CardContent className="space-y-3">
				{invoices.isPending ? (
					<Skeleton className="h-10 w-full" />
				) : invoices.isError ? (
					<p className="text-sm text-destructive">
						{getErrorMessage(invoices.error, "Không tải được hoá đơn")}
					</p>
				) : invoices.data.items.length === 0 ? (
					<p className="text-sm text-muted-foreground">Chưa có hoá đơn.</p>
				) : (
					<ul className="space-y-2 text-sm">
						{invoices.data.items.map((vi) => (
							<li
								key={vi.id}
								className="flex items-start justify-between gap-2"
							>
								<div className="min-w-0">
									<Link
										to="/vendor-invoices/$invoiceId"
										params={{ invoiceId: vi.id }}
										className="font-mono hover:underline"
									>
										{vi.invoice_number}
									</Link>
									<div className="text-xs text-muted-foreground">
										HĐ {vi.number} · {formatDate(vi.invoice_date)} ·{" "}
										{formatMoney(vi.total_amount, vi.currency)}
									</div>
								</div>
								<StatusBadge status={vi.status} map={invoiceStatusMap} />
							</li>
						))}
					</ul>
				)}
				{canCreate && gr.status === "POSTED" && (
					<Link
						to="/vendor-invoices/new"
						search={{ vendor_id: vendorId, gr_ids: [gr.id] }}
						className={buttonVariants({ variant: "outline", size: "sm" })}
					>
						<FilePlusIcon />
						Lập hoá đơn
					</Link>
				)}
			</CardContent>
		</Card>
	);
}
