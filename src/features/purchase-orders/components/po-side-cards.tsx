import { Link } from "@tanstack/react-router";
import type { PurchaseOrderDetail } from "#/api/purchase-order-api";
import { StatusBadge } from "#/components/common/status-badge";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { usePermission } from "#/features/auth/permissions";
import { stockDocStatusMap } from "#/features/stock-docs/constants";
import { formatDateTime, userName } from "#/lib/format";

/** Phiếu nhập kho có dòng của PO (mọi trạng thái) */
export function PoReceiptsCard({ po }: { po: PurchaseOrderDetail }) {
	const canView = usePermission("GOODS_RECEIPT_VIEW");
	return (
		<Card>
			<CardHeader>
				<CardTitle>Phiếu nhập kho</CardTitle>
				<CardDescription>Các lần nhận hàng theo phiếu này.</CardDescription>
			</CardHeader>
			<CardContent>
				{po.receipts.length === 0 ? (
					<p className="text-sm text-muted-foreground">
						Chưa nhận hàng lần nào.
					</p>
				) : (
					<ul className="divide-y">
						{po.receipts.map((receipt) => (
							<li
								key={receipt.id}
								className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0"
							>
								<div className="min-w-0">
									{canView ? (
										<Link
											to="/goods-receipts/$grId"
											params={{ grId: receipt.id }}
											className="font-mono text-sm hover:underline"
										>
											{receipt.gr_number}
										</Link>
									) : (
										<div className="font-mono text-sm">{receipt.gr_number}</div>
									)}
									<div className="text-xs text-muted-foreground">
										Nhận {formatDateTime(receipt.received_at)}
										{receipt.posted_at &&
											` · Ghi sổ ${formatDateTime(receipt.posted_at)}`}
									</div>
								</div>
								<StatusBadge status={receipt.status} map={stockDocStatusMap} />
							</li>
						))}
					</ul>
				)}
			</CardContent>
		</Card>
	);
}

/** Ai tạo / xác nhận / huỷ phiếu, lúc nào */
export function PoHistoryCard({ po }: { po: PurchaseOrderDetail }) {
	const events = [
		{ label: "Tạo phiếu", by: po.created_by, at: po.created_at },
		po.confirmed_by && po.confirmed_at
			? { label: "Xác nhận", by: po.confirmed_by, at: po.confirmed_at }
			: null,
		po.cancelled_by && po.cancelled_at
			? {
					label: "Huỷ phiếu",
					by: po.cancelled_by,
					at: po.cancelled_at,
					note: po.cancel_reason,
				}
			: null,
	].filter((e) => e !== null);

	return (
		<Card>
			<CardHeader>
				<CardTitle>Lịch sử</CardTitle>
			</CardHeader>
			<CardContent>
				<ol className="space-y-3">
					{events.map((event) => (
						<li key={event.label} className="text-sm">
							<div className="font-medium">{event.label}</div>
							<div className="text-xs text-muted-foreground">
								{userName(event.by)} · {formatDateTime(event.at)}
							</div>
							{"note" in event && event.note && (
								<div className="mt-1 rounded-xl bg-muted/50 px-3 py-2 text-xs">
									Lý do: {event.note}
								</div>
							)}
						</li>
					))}
				</ol>
				<p className="mt-4 text-xs text-muted-foreground">
					Cập nhật lần cuối {formatDateTime(po.updated_at)}
				</p>
			</CardContent>
		</Card>
	);
}
