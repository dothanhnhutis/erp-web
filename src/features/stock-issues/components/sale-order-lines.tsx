import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { LoadError } from "#/components/common/load-error";
import { WarningBox } from "#/components/common/warning-box";
import { Skeleton } from "#/components/ui/skeleton";
import {
	type DeliveryDraft,
	type DeliveryDrafts,
	deliveryRows,
	draftIssues,
} from "#/features/sales-orders/delivery";
import { soDetailQueryOptions } from "#/features/sales-orders/queries";
import { DeliveryRows } from "./delivery-rows";

export function SaleOrderLines({
	orderId,
	drafts,
	onChange,
}: {
	orderId: string;
	drafts: DeliveryDrafts;
	onChange: (lineId: string, patch: DeliveryDraft) => void;
}) {
	const order = useQuery(soDetailQueryOptions(orderId));
	if (order.isPending) return <Skeleton className="h-28 w-full rounded-2xl" />;
	if (!order.data)
		return (
			<LoadError
				error={order.error}
				fallback="Không tải được các dòng của đơn bán"
				onRetry={() => order.refetch()}
			/>
		);

	const rows = deliveryRows(order.data.lines, drafts);
	const pending = draftIssues(order.data);
	return (
		<div className="space-y-3">
			{pending.length > 0 && (
				<WarningBox>
					Đơn đang có phiếu xuất nháp{" "}
					{pending.map((issue, i) => (
						<span key={issue.id}>
							{i > 0 && ", "}
							<Link
								to="/stock-issues/$issueId"
								params={{ issueId: issue.id }}
								className="font-mono underline underline-offset-4"
							>
								{issue.issue_number}
							</Link>
						</span>
					))}
					. Số còn phải giao bên dưới chưa trừ hàng trong phiếu nháp.
				</WarningBox>
			)}
			<div>
				<p className="text-sm font-medium">Hàng còn phải giao</p>
				<p className="text-sm text-muted-foreground">
					Lô / vị trí được chọn theo FEFO khi tạo phiếu. Bỏ chọn hết để tạo
					phiếu chưa có dòng.
				</p>
			</div>
			{rows.length > 0 ? (
				<DeliveryRows rows={rows} onChange={onChange} />
			) : (
				<p className="text-sm text-muted-foreground">
					Đơn không còn dòng nào phải giao.
				</p>
			)}
		</div>
	);
}
