import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ScaleIcon } from "lucide-react";
import type { ProductionOrderDetail } from "#/api/production-order-api";
import {
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { LoadError } from "#/components/common/load-error";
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
import { orderWeighingQueryOptions } from "#/features/production-orders/queries";
import { ItemCell, LotLink } from "#/features/stock-docs/components/line-cells";
import { numberCell } from "#/features/stock-reports/components/stock-card-table";
import { formatDateTime, userName } from "#/lib/format";
import { countDone } from "../progress";
import { BaseQty, WeighingMaterials } from "./weighing-materials";

type Loss = ProductionOrderDetail["losses"][number];
const col = createDataTableColumns<Loss>();
const lossColumns = col.columns([
	col.display({
		id: "item",
		header: "Nguyên liệu",
		cell: ({ row: { original: l } }) => <ItemCell item={l.item} />,
	}),
	col.display({
		id: "lot",
		header: "Lô",
		cell: ({ row: { original: l } }) => (
			<LotLink lot={{ id: l.lot_id, lot_code: l.lot_code }} />
		),
	}),
	col.accessor("qty_base", {
		header: "Hỏng bỏ",
		meta: numberCell,
		cell: ({ row: { original: l } }) => (
			<BaseQty qty={l.qty_base} uom={l.item.base_uom_code} />
		),
	}),
	col.display({
		id: "by",
		header: "Người ghi",
		cell: ({ row: { original: l } }) => (
			<div className="text-xs">
				{userName(l.created_by)}
				<div className="text-muted-foreground">
					{formatDateTime(l.created_at)}
				</div>
			</div>
		),
	}),
]);

export function WeighingTab({ order }: { order: ProductionOrderDetail }) {
	const weighing = useQuery(orderWeighingQueryOptions(order.id));
	const canWeigh = usePermission("STOCK_ISSUE_WEIGH");
	const active = order.status === "RELEASED" || order.status === "IN_PROGRESS";
	if (weighing.isPending)
		return <Skeleton className="h-64 w-full rounded-2xl" />;
	if (!weighing.data)
		return (
			<LoadError
				error={weighing.error}
				fallback="Không tải được lịch sử cân"
				onRetry={() => weighing.refetch()}
			/>
		);
	const { done, total } = countDone(weighing.data.materials);
	return (
		<div className="space-y-4">
			{order.losses.length > 0 && (
				<Card>
					<CardHeader>
						<CardTitle>Nguyên liệu hỏng bỏ khi huỷ mẻ</CardTitle>
						<CardDescription>
							Phần đã lấy ra cân mà không trả lại kho.
						</CardDescription>
					</CardHeader>
					<CardContent>
						<DataTable
							columns={lossColumns}
							data={order.losses}
							getRowId={(l) => l.id}
						/>
					</CardContent>
				</Card>
			)}
			<div className="flex flex-wrap items-center justify-between gap-3">
				<p className="text-sm">
					{order.status === "CANCELLED" ? (
						"Lệnh đã huỷ, dưới đây là lịch sử cân."
					) : (
						<>
							Đã cân đủ{" "}
							<b className="tabular-nums">
								{done}/{total}
							</b>{" "}
							nguyên liệu
						</>
					)}
				</p>
				{active && canWeigh && (
					<Link
						to="/weighing/$orderId"
						params={{ orderId: order.id }}
						className={buttonVariants()}
					>
						<ScaleIcon />
						Cân nguyên liệu
					</Link>
				)}
			</div>
			<WeighingMaterials weighing={weighing.data} />
		</div>
	);
}
