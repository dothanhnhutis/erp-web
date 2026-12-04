import { useQuery } from "@tanstack/react-query";
import type { RowSelectionState } from "@tanstack/react-table";
import { ShoppingCartIcon } from "lucide-react";
import { useState } from "react";
import type { LowStockItem } from "#/api/stock-api";
import {
	createDataTableColumns,
	DataTable,
	selectionColumn,
} from "#/components/common/data-table";
import { FilterSelect } from "#/components/common/filter-select";
import { Button } from "#/components/ui/button";
import { usePermission } from "#/features/auth/permissions";
import { itemTypeOptions } from "#/features/items/constants";
import { ItemCell } from "#/features/stock-docs/components/line-cells";
import { LocationFilter } from "#/features/warehouse/components/warehouse-filters";
import { formatNumber } from "#/lib/format";
import { sameDecimal } from "#/lib/master-data";
import { type AlertTabProps, toLowStockQuery } from "../alert-search";
import { lowStockAlertsQueryOptions } from "../queries";
import { CreatePoDialog, MAX_PO_ITEMS } from "./create-po-dialog";
import { numberCell } from "./stock-card-table";

const col = createDataTableColumns<LowStockItem>();
const qty = (v: string) =>
	sameDecimal(v, "0") ? (
		<span className="text-muted-foreground">0</span>
	) : (
		formatNumber(v)
	);

const dataColumns = col.columns([
	col.display({
		id: "item",
		header: "Hàng hoá",
		cell: ({ row: { original: r } }) => <ItemCell item={r.item} />,
	}),
	col.display({
		id: "uom",
		header: "ĐVT",
		meta: { className: "text-muted-foreground whitespace-nowrap" },
		cell: ({ row: { original: r } }) => r.item.base_uom_code,
	}),
	col.accessor("min_stock_qty_base", {
		header: "Tối thiểu",
		meta: numberCell,
		cell: ({ getValue }) => formatNumber(getValue()),
	}),
	col.accessor("released_qty_base", {
		header: "Đã duyệt",
		meta: numberCell,
		cell: ({ getValue }) => qty(getValue()),
	}),
	col.accessor("quarantine_qty_base", {
		header: "Chờ QC",
		meta: numberCell,
		cell: ({ getValue }) => qty(getValue()),
	}),
	col.accessor("on_order_qty_base", {
		header: "PO đang về",
		meta: numberCell,
		cell: ({ getValue }) => qty(getValue()),
	}),
	col.accessor("available_qty_base", {
		header: "Khả dụng",
		meta: numberCell,
		cell: ({ getValue }) => qty(getValue()),
	}),
	col.accessor("shortage_qty_base", {
		header: "Thiếu",
		meta: {
			...numberCell,
			className: `${numberCell.className} text-destructive`,
		},
		cell: ({ getValue }) => formatNumber(getValue()),
	}),
	col.accessor("suggested_order_qty_base", {
		header: "Nên đặt",
		meta: { ...numberCell, className: `${numberCell.className} font-medium` },
		cell: ({ row: { original: r } }) => (
			<div>
				{formatNumber(r.suggested_order_qty_base)}
				{r.reorder_qty_base && (
					<div className="text-xs font-normal text-muted-foreground">
						gợi ý ≥ {formatNumber(r.reorder_qty_base)}
					</div>
				)}
			</div>
		),
	}),
]);
const selectableColumns = [selectionColumn<LowStockItem>(), ...dataColumns];

/** Hàng dưới tồn tối thiểu (đã duyệt + chờ QC + PO đang về < tối thiểu) → tạo PO */
export function LowStockTab({ search, onFilter, onSearch }: AlertTabProps) {
	const canCreatePo = usePermission("PURCHASE_ORDER_CREATE");
	const list = useQuery(lowStockAlertsQueryOptions(toLowStockQuery(search)));
	// Giữ cả dòng đã chọn (kể cả khi chuyển trang) để đưa vào PO
	const [selected, setSelected] = useState<Record<string, LowStockItem>>({});
	const [dialogOpen, setDialogOpen] = useState(false);
	const selection: RowSelectionState = Object.fromEntries(
		Object.keys(selected).map((id) => [id, true]),
	);
	const chosen = Object.values(selected);
	const tooMany = chosen.length > MAX_PO_ITEMS;

	const filter = (patch: Parameters<typeof onFilter>[0]) => {
		setSelected({});
		onFilter(patch);
	};

	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-center gap-2">
				<LocationFilter
					value={search.location_id}
					onChange={(location_id) => filter({ location_id })}
				/>
				<FilterSelect
					value={search.item_type}
					onChange={(item_type) => filter({ item_type })}
					options={itemTypeOptions}
					allLabel="Mọi loại hàng"
				/>
				{canCreatePo && (
					<div className="ml-auto flex items-center gap-2">
						{chosen.length > 0 && (
							<Button variant="ghost" size="sm" onClick={() => setSelected({})}>
								Bỏ chọn
							</Button>
						)}
						<Button
							disabled={chosen.length === 0 || tooMany}
							title={
								tooMany
									? `Tối đa ${MAX_PO_ITEMS} hàng mỗi phiếu`
									: chosen.length === 0
										? "Chọn các hàng cần đặt"
										: undefined
							}
							onClick={() => setDialogOpen(true)}
						>
							<ShoppingCartIcon />
							Tạo PO{chosen.length > 0 && ` (${chosen.length})`}
						</Button>
					</div>
				)}
			</div>
			<p className="text-sm text-muted-foreground">
				Khả dụng = lô đã duyệt + lô chờ QC (chưa hết hạn) + PO đã xác nhận chưa
				nhận đủ. Lọc kho chỉ áp cho phần tồn; PO đang về tính chung mọi kho. Số
				lượng theo đơn vị cơ sở.
			</p>
			<DataTable
				columns={canCreatePo ? selectableColumns : dataColumns}
				data={list.data?.items}
				getRowId={(r) => r.item.id}
				isLoading={list.isPending}
				isFetching={list.isFetching}
				error={list.error}
				onRetry={() => list.refetch()}
				pagination={list.data?.pagination}
				onPageChange={(page) => onSearch({ page })}
				onPageSizeChange={(page_size) =>
					onSearch({ page_size, page: undefined })
				}
				rowSelection={selection}
				onRowSelectionChange={(next) => {
					const rows = list.data?.items ?? [];
					setSelected((prev) => {
						const result = { ...prev };
						for (const row of rows) {
							if (next[row.item.id]) result[row.item.id] = row;
							else delete result[row.item.id];
						}
						return result;
					});
				}}
				enableRowSelection={canCreatePo}
				emptyMessage="Không có hàng nào dưới tồn tối thiểu"
			/>
			{canCreatePo && chosen.length > 0 && !tooMany && (
				<CreatePoDialog
					key={Object.keys(selected).sort().join(",")}
					open={dialogOpen}
					onOpenChange={setDialogOpen}
					items={chosen}
				/>
			)}
		</div>
	);
}
