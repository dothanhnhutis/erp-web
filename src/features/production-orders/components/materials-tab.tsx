import { useQuery } from "@tanstack/react-query";
import type {
	MaterialShortage,
	OrderMaterial,
	ProductionOrderDetail,
} from "#/api/production-order-api";
import {
	createDataTableColumns,
	DataTable,
	type DataTableColumnDef,
} from "#/components/common/data-table";
import { Badge } from "#/components/ui/badge";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { rateToPercent } from "#/features/boms/constants";
import { ItemCell } from "#/features/stock-docs/components/line-cells";
import { numberCell } from "#/features/stock-reports/components/stock-card-table";
import { formatNumber } from "#/lib/format";
import { sameDecimal } from "#/lib/master-data";
import { orderMaterialsQueryOptions } from "../queries";

const col = createDataTableColumns<OrderMaterial>();
const num = (v: string | null) =>
	v === null ? "—" : sameDecimal(v, "0") ? "" : formatNumber(v);

const baseColumns = col.columns([
	col.accessor("line_no", {
		header: "#",
		meta: { className: "w-10 text-muted-foreground tabular-nums" },
	}),
	col.display({
		id: "item",
		header: "Hàng",
		cell: ({ row: { original: m } }) => (
			<div className="space-y-1">
				<ItemCell item={m.item} />
				<div className="flex flex-wrap gap-1">
					{!m.is_stock_tracked && (
						<Badge variant="secondary">Không quản lý tồn</Badge>
					)}
					{m.is_lot_managed && <Badge variant="outline">Theo lô</Badge>}
				</div>
			</div>
		),
	}),
	col.display({
		id: "uom",
		header: "ĐVT",
		meta: { className: "text-muted-foreground" },
		cell: ({ row: { original: m } }) => m.item.base_uom_code,
	}),
	col.accessor("standard_qty_base", {
		header: "Định mức",
		meta: numberCell,
		cell: ({ getValue }) => formatNumber(getValue()),
	}),
	col.accessor("scrap_rate", {
		header: "Hao hụt",
		meta: numberCell,
		cell: ({ getValue }) =>
			rateToPercent(getValue()) ? `${rateToPercent(getValue())}%` : "",
	}),
	col.accessor("required_qty_base", {
		header: "Cần xuất",
		meta: { ...numberCell, className: `${numberCell.className} font-medium` },
		cell: ({ getValue }) => formatNumber(getValue()),
	}),
	col.accessor("issued_qty_base", {
		header: "Đã xuất",
		meta: numberCell,
		cell: ({ getValue }) => num(getValue()),
	}),
	col.accessor("returned_qty_base", {
		header: "Đã trả",
		meta: numberCell,
		cell: ({ getValue }) => num(getValue()),
	}),
	col.accessor("remaining_qty_base", {
		header: "Còn phải xuất",
		meta: numberCell,
		cell: ({ row: { original: m } }) =>
			!m.is_stock_tracked ? (
				"—"
			) : sameDecimal(m.remaining_qty_base, "0") ? (
				<span className="text-emerald-700 dark:text-emerald-400">Đủ</span>
			) : (
				<span className="text-amber-700 dark:text-amber-400">
					{formatNumber(m.remaining_qty_base)}
				</span>
			),
	}),
]);

/** Sau khi hoàn thành: lượng dùng / hỏng đã khai */
const usageColumns = col.columns([
	col.accessor("used_qty_base", {
		header: "Dùng",
		meta: numberCell,
		cell: ({ getValue }) => num(getValue()),
	}),
	col.accessor("damaged_qty_base", {
		header: "Hỏng",
		meta: numberCell,
		cell: ({ getValue }) => num(getValue()),
	}),
	col.accessor("variance_notes", {
		header: "Ghi chú lệch",
		meta: { className: "max-w-60 text-xs text-muted-foreground" },
		cell: ({ getValue }) => getValue() ?? "",
	}),
]);

function MaterialsTable({
	materials,
	columns,
}: {
	materials: OrderMaterial[];
	columns: DataTableColumnDef<OrderMaterial>[];
}) {
	return (
		<DataTable
			columns={columns}
			data={materials}
			getRowId={(m) => m.id}
			emptyMessage="Không có dòng định mức"
		/>
	);
}

/** Định mức của lệnh theo pha (đơn vị chính của hàng) + thiếu hụt khi đang chờ xuất */
export function MaterialsTab({ order }: { order: ProductionOrderDetail }) {
	const columns =
		order.status === "COMPLETED"
			? [...baseColumns, ...usageColumns]
			: baseColumns;
	const active = order.status === "RELEASED" || order.status === "IN_PROGRESS";

	if (order.status === "DRAFT")
		return (
			<Card>
				<CardContent className="py-10 text-center text-sm text-muted-foreground">
					Định mức được chụp từ công thức v{order.bom_version} khi phát lệnh.
				</CardContent>
			</Card>
		);

	return (
		<div className="space-y-6">
			{active && <ShortageCard orderId={order.id} />}
			{order.production_type === "PACKAGING" || order.phases.length === 0 ? (
				<Card>
					<CardHeader>
						<CardTitle>Định mức</CardTitle>
					</CardHeader>
					<CardContent>
						<MaterialsTable materials={order.materials} columns={columns} />
					</CardContent>
				</Card>
			) : (
				order.phases.map((phase) => (
					<Card key={phase.id}>
						<CardHeader>
							<CardTitle>
								<span className="font-mono">Pha {phase.code}</span> ·{" "}
								{phase.name}
							</CardTitle>
							{phase.instructions && (
								<CardDescription className="whitespace-pre-line">
									{phase.instructions}
								</CardDescription>
							)}
						</CardHeader>
						<CardContent>
							<MaterialsTable
								materials={order.materials.filter(
									(m) => m.phase_code === phase.code,
								)}
								columns={columns}
							/>
						</CardContent>
					</Card>
				))
			)}
		</div>
	);
}

const shortCol = createDataTableColumns<MaterialShortage>();
const shortageColumns = shortCol.columns([
	shortCol.display({
		id: "item",
		header: "Hàng",
		cell: ({ row: { original: s } }) => <ItemCell item={s.item} />,
	}),
	shortCol.accessor("required_qty_base", {
		header: "Cần",
		meta: numberCell,
		cell: ({ getValue }) => formatNumber(getValue()),
	}),
	shortCol.accessor("issued_qty_base", {
		header: "Đã xuất",
		meta: numberCell,
		cell: ({ getValue }) => num(getValue()),
	}),
	shortCol.accessor("reserved_qty_base", {
		header: "Đang giữ",
		meta: numberCell,
		cell: ({ getValue }) => num(getValue()),
	}),
	shortCol.accessor("available_qty_base", {
		header: "Còn dùng được",
		meta: numberCell,
		cell: ({ getValue }) => num(getValue()),
	}),
	shortCol.accessor("short_qty_base", {
		header: "Thiếu",
		meta: { ...numberCell, className: `${numberCell.className} font-medium` },
		cell: ({ row: { original: s } }) =>
			sameDecimal(s.short_qty_base, "0") ? (
				<span className="text-emerald-700 dark:text-emerald-400">—</span>
			) : (
				<span className="text-destructive">
					{formatNumber(s.short_qty_base)} {s.item.base_uom_code}
				</span>
			),
	}),
]);

/** Tình hình nguyên vật liệu theo hàng (tính lại mỗi lần mở) */
export function ShortageCard({ orderId }: { orderId: string }) {
	const shortages = useQuery(orderMaterialsQueryOptions(orderId));
	const shortCount = (shortages.data ?? []).filter(
		(s) => !sameDecimal(s.short_qty_base, "0"),
	).length;
	return (
		<Card>
			<CardHeader>
				<CardTitle>Tình hình nguyên vật liệu</CardTitle>
				<CardDescription>
					{shortCount > 0
						? `${shortCount} hàng còn thiếu. Hàng theo lô: "còn dùng được" là tồn chưa ai giữ — chọn lô để giữ ở tab Giữ hàng.`
						: "Cần = đã xuất + đang giữ + còn dùng được; còn dùng được là lô đã duyệt, còn hạn tới hết kế hoạch, ở vị trí bảo quản."}
				</CardDescription>
			</CardHeader>
			<CardContent>
				<DataTable
					columns={shortageColumns}
					data={shortages.data}
					getRowId={(s) => s.item.id}
					isLoading={shortages.isPending}
					error={shortages.error}
					onRetry={() => shortages.refetch()}
					emptyMessage="Lệnh không có nguyên vật liệu quản lý tồn"
				/>
			</CardContent>
		</Card>
	);
}
