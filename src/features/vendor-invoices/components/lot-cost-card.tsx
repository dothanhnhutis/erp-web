import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Badge } from "#/components/ui/badge";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { Skeleton } from "#/components/ui/skeleton";
import { getErrorMessage } from "#/lib/form-errors";
import { formatDateTime, formatMoney } from "#/lib/format";
import { costAdjListQueryOptions } from "../queries";
import { SignedMoney } from "./signed-money";

/** Các lần điều chỉnh giá vốn của một lô do hoá đơn NCC (mới nhất trước) */
export function LotCostCard({
	lotId,
	baseUomCode,
}: {
	lotId: string;
	baseUomCode: string;
}) {
	const query = { lot_id: lotId, page_size: 10 };
	const list = useQuery(costAdjListQueryOptions(query));

	return (
		<Card>
			<CardHeader>
				<CardTitle>Điều chỉnh giá vốn</CardTitle>
				<CardDescription>Theo hoá đơn NCC đã ghi sổ / huỷ.</CardDescription>
			</CardHeader>
			<CardContent>
				{list.isPending ? (
					<Skeleton className="h-12 w-full" />
				) : list.isError ? (
					<p className="text-sm text-destructive">
						{getErrorMessage(list.error, "Không tải được điều chỉnh giá vốn")}
					</p>
				) : list.data.items.length === 0 ? (
					<p className="text-sm text-muted-foreground">
						Chưa có điều chỉnh nào.
					</p>
				) : (
					<ol className="space-y-3">
						{list.data.items.map((adj) => (
							<li key={adj.id} className="text-sm">
								<div className="flex items-center justify-between gap-2">
									<Link
										to="/cost-adjustments/$adjustmentId"
										params={{ adjustmentId: adj.id }}
										className="font-mono hover:underline"
									>
										{adj.invoice.invoice_number}
									</Link>
									<SignedMoney value={adj.amount_vnd} />
								</div>
								<div className="text-xs text-muted-foreground">
									{formatDateTime(adj.adjusted_at)} ·{" "}
									{formatMoney(adj.old_unit_cost_vnd, "VND")} →{" "}
									{formatMoney(adj.new_unit_cost_vnd, "VND")} / {baseUomCode}
								</div>
								{adj.reverses_adjustment_id && (
									<Badge variant="outline" className="mt-1">
										Đảo (huỷ hoá đơn)
									</Badge>
								)}
							</li>
						))}
					</ol>
				)}
				{list.data && list.data.pagination.total > list.data.items.length && (
					<Link
						to="/cost-adjustments"
						search={{ lot_id: lotId }}
						className="mt-3 inline-block text-sm underline"
					>
						Xem tất cả {list.data.pagination.total} lần điều chỉnh
					</Link>
				)}
			</CardContent>
		</Card>
	);
}
