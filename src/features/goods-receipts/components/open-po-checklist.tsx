import { useQuery } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type { PurchaseOrder } from "#/api/purchase-order-api";
import { StatusBadge } from "#/components/common/status-badge";
import { Checkbox } from "#/components/ui/checkbox";
import { Skeleton } from "#/components/ui/skeleton";
import { poStatusMap } from "#/features/purchase-orders/constants";
import { poKeys } from "#/features/purchase-orders/queries";
import { getErrorMessage } from "#/lib/form-errors";
import { formatDate, formatMoney } from "#/lib/format";
import { cn } from "#/lib/utils";

/** PO đang chờ nhận hàng (đã xác nhận / nhận một phần) của một NCC, cũ trước */
export function useOpenPurchaseOrders(vendorId: string | undefined) {
	return useQuery({
		queryKey: [...poKeys.lists(), "open", vendorId],
		enabled: !!vendorId,
		queryFn: async () => {
			const fetch = (status: "CONFIRMED" | "PARTIALLY_RECEIVED") =>
				globalServices.purchaseOrder.list({
					vendor_id: vendorId,
					status,
					page_size: 100,
					sort: "order_date:asc",
				});
			const [confirmed, partial] = await Promise.all([
				fetch("CONFIRMED"),
				fetch("PARTIALLY_RECEIVED"),
			]);
			return [...partial.data.items, ...confirmed.data.items].sort((a, b) =>
				a.order_date.localeCompare(b.order_date),
			);
		},
	});
}

/** Chọn nhiều PO đang mở của NCC để điền sẵn dòng phiếu nhập */
export function OpenPoChecklist({
	vendorId,
	value,
	onChange,
	invalid,
}: {
	vendorId: string | undefined;
	value: string[];
	onChange: (ids: string[]) => void;
	invalid?: boolean;
}) {
	const pos = useOpenPurchaseOrders(vendorId);

	if (!vendorId)
		return (
			<p className="text-sm text-muted-foreground">Chọn nhà cung cấp trước.</p>
		);
	if (pos.isPending)
		return (
			<div className="space-y-2">
				<Skeleton className="h-12 w-full" />
				<Skeleton className="h-12 w-full" />
			</div>
		);
	if (pos.isError)
		return (
			<p className="text-sm text-destructive">
				{getErrorMessage(pos.error, "Không tải được phiếu mua hàng")}
			</p>
		);
	if (pos.data.length === 0)
		return (
			<p className="text-sm text-muted-foreground">
				NCC này không có phiếu mua hàng nào đang chờ nhận hàng.
			</p>
		);

	const toggle = (po: PurchaseOrder, checked: boolean) =>
		onChange(checked ? [...value, po.id] : value.filter((id) => id !== po.id));

	return (
		<ul
			className={cn(
				"max-h-72 divide-y overflow-y-auto rounded-2xl border",
				invalid && "border-destructive",
			)}
		>
			{pos.data.map((po) => {
				const checked = value.includes(po.id);
				return (
					<li key={po.id}>
						<label
							htmlFor={`open-po-${po.id}`}
							className="flex cursor-pointer items-center gap-3 px-3 py-2.5 hover:bg-muted/50"
						>
							<Checkbox
								id={`open-po-${po.id}`}
								checked={checked}
								onCheckedChange={(next) => toggle(po, next)}
							/>
							<span className="min-w-0 flex-1">
								<span className="flex flex-wrap items-center gap-2">
									<span className="font-mono text-sm">{po.po_number}</span>
									<StatusBadge status={po.status} map={poStatusMap} />
								</span>
								<span className="block text-xs text-muted-foreground">
									Đặt {formatDate(po.order_date)}
									{po.expected_delivery_date &&
										` · Giao dự kiến ${formatDate(po.expected_delivery_date)}`}
								</span>
							</span>
							<span className="shrink-0 text-sm whitespace-nowrap">
								{formatMoney(po.total_amount, po.currency)}
							</span>
						</label>
					</li>
				);
			})}
		</ul>
	);
}
