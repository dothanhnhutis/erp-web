import { PencilIcon, PlusIcon } from "lucide-react";
import { useMemo } from "react";
import globalServices from "#/api/global";
import type {
	StockOpeningDetail,
	StockOpeningLine,
} from "#/api/stock-opening-api";
import {
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { DeleteAction } from "#/components/common/delete-action";
import { StatusBadge } from "#/components/common/status-badge";
import { SortHint, useLineSort } from "#/components/common/use-line-sort";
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
	BinCell,
	ItemCell,
	LotLink,
	QtyCell,
	VendorLotCell,
} from "#/features/stock-docs/components/line-cells";
import { lotStatusMap } from "#/features/stock-docs/constants";
import { useDialogState } from "#/hooks/use-dialog-state";
import { formatMoney, formatNumber, formatUnitCost } from "#/lib/format";
import { useOpeningMutations } from "../hooks";
import { openingKeys } from "../queries";
import { OpeningLineDialog } from "./opening-line-dialog";

const col = createDataTableColumns<StockOpeningLine>();
const right = {
	className: "text-right whitespace-nowrap",
	headerClassName: "text-right",
};

export function OpeningLinesCard({ opening }: { opening: StockOpeningDetail }) {
	const canEdit =
		usePermission("STOCK_OPENING_UPDATE") && opening.status === "DRAFT";
	const posted = opening.status !== "DRAFT";
	const dialog = useDialogState<StockOpeningLine>();
	const { openEdit } = dialog;
	const { removeLine } = useOpeningMutations(opening.id);
	const { mutateAsync: removeLineAsync } = removeLine;
	const { canSort, lineNo, rowProps } = useLineSort({
		doc: opening,
		queryKey: openingKeys.detail(opening.id),
		api: globalServices.stockOpening,
		enabled: canEdit,
	});
	const totalValue = opening.total_value_vnd;

	const columns = useMemo(
		() =>
			col.columns([
				col.accessor("line_no", {
					header: "#",
					meta: {
						className: "w-10 text-muted-foreground",
						headerClassName: "w-10",
					},
					cell: ({ row, getValue }) => lineNo(row.index, getValue()),
				}),
				col.display({
					id: "item",
					header: "Hàng hoá",
					cell: ({ row: { original: line } }) => (
						<ItemCell item={line.item} notes={line.notes} />
					),
				}),
				col.display({
					id: "qty",
					header: "Số lượng",
					meta: right,
					cell: ({ row: { original: line } }) => (
						<QtyCell
							qty={line.qty}
							uomCode={line.uom_code}
							qtyBase={line.qty_base}
							baseUomCode={line.item.base_uom_code}
						/>
					),
				}),
				col.display({
					id: "bin",
					header: "Vị trí",
					cell: ({ row: { original: line } }) => <BinCell bin={line.bin} />,
				}),
				col.display({
					id: "lot",
					header: "Lô",
					cell: ({ row: { original: line } }) =>
						line.lot ? (
							<LotLink lot={line.lot} />
						) : line.lot_code ? (
							<span className="font-mono text-xs">{line.lot_code}</span>
						) : (
							<span className="text-xs text-muted-foreground">
								Hệ thống cấp
							</span>
						),
				}),
				col.display({
					id: "vendor_lot",
					header: "Lô NCC",
					cell: ({ row: { original: line } }) => (
						<VendorLotCell vendorLot={line.vendor_lot} />
					),
				}),
				col.accessor("lot_status", {
					header: "QC",
					cell: ({ getValue }) => (
						<StatusBadge status={getValue()} map={lotStatusMap} />
					),
				}),
				col.accessor("unit_cost_vnd", {
					header: "Giá vốn / ĐV cơ sở",
					meta: right,
					cell: ({ getValue }) => formatUnitCost(getValue()),
				}),
				col.accessor("value_vnd", {
					header: "Giá trị (VND)",
					meta: { ...right, footerClassName: "text-right font-semibold" },
					cell: ({ getValue }) => formatNumber(getValue()),
					footer: () => formatMoney(totalValue, "VND"),
				}),
				col.accessor("package_count", {
					header: "Thùng",
					meta: right,
					cell: ({ getValue }) => getValue() ?? "—",
				}),
				...(canEdit
					? [
							col.display({
								id: "actions",
								header: "",
								meta: { className: "w-20" },
								cell: ({ row: { original: line } }) => (
									<div className="flex justify-end">
										<Button
											variant="ghost"
											size="icon-sm"
											aria-label={`Sửa dòng ${line.line_no}`}
											onClick={() => openEdit(line)}
										>
											<PencilIcon />
										</Button>
										<DeleteAction
											size="sm"
											iconOnly
											label="Xoá dòng"
											title={`Xoá dòng ${line.line_no} (${line.item.code})?`}
											description={undefined}
											successMessage="Đã xoá dòng"
											onDelete={() => removeLineAsync(line.id)}
										/>
									</div>
								),
							}),
						]
					: []),
			]),
		[canEdit, openEdit, removeLineAsync, lineNo, totalValue],
	);

	return (
		<Card>
			<CardHeader className="flex flex-row items-start justify-between gap-4">
				<div className="space-y-1.5">
					<CardTitle>Hàng tồn</CardTitle>
					<CardDescription>
						{opening.lines.length} dòng
						{posted
							? " · Lô đã được tạo khi ghi sổ."
							: " · Giá vốn tính theo đơn vị cơ sở của hàng."}
						{canSort && <SortHint />}
					</CardDescription>
				</div>
				{canEdit && (
					<Button variant="outline" onClick={dialog.openCreate}>
						<PlusIcon />
						Thêm dòng
					</Button>
				)}
			</CardHeader>
			<CardContent>
				<DataTable
					columns={columns}
					data={opening.lines}
					rowProps={rowProps}
					getRowId={(line) => line.id}
					emptyMessage="Chưa có dòng nào."
				/>
			</CardContent>

			<OpeningLineDialog
				key={dialog.key}
				open={dialog.open}
				onOpenChange={dialog.onOpenChange}
				opening={opening}
				line={dialog.target ?? undefined}
			/>
		</Card>
	);
}
