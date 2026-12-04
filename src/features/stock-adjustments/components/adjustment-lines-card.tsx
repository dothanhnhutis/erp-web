import { PencilIcon, PlusIcon } from "lucide-react";
import { useMemo } from "react";
import type {
	StockAdjustmentDetail,
	StockAdjustmentLine,
} from "#/api/stock-adjustment-api";
import {
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { DeleteAction } from "#/components/common/delete-action";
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
	DeltaQty,
	ItemCell,
	LotCell,
} from "#/features/stock-docs/components/line-cells";
import { useInitialLot } from "#/features/stock-docs/use-initial-lot";
import { useDialogState } from "#/hooks/use-dialog-state";
import { useAdjustmentMutations } from "../hooks";
import { AdjustmentLineDialog } from "./adjustment-line-dialog";

const col = createDataTableColumns<StockAdjustmentLine>();

/** Dòng điều chỉnh tồn. Chỉ phiếu nháp thêm / sửa / xoá được dòng */
export function AdjustmentLinesCard({
	adjustment,
	addLotId,
	onAddLotConsumed,
}: {
	adjustment: StockAdjustmentDetail;
	/** Mở sẵn dialog thêm dòng cho lô này (một lần) */
	addLotId?: string;
	onAddLotConsumed: () => void;
}) {
	const canEdit =
		usePermission("STOCK_ADJUSTMENT_UPDATE") && adjustment.status === "DRAFT";
	const dialog = useDialogState<StockAdjustmentLine>();
	const { openEdit, openCreate } = dialog;
	const { removeLine } = useAdjustmentMutations(adjustment.id);
	const { mutateAsync: removeLineAsync } = removeLine;
	const [initialLot, clearInitialLot] = useInitialLot({
		lotId: addLotId,
		enabled: canEdit,
		openCreate,
		onConsumed: onAddLotConsumed,
	});

	const columns = useMemo(
		() =>
			col.columns([
				col.accessor("line_no", {
					header: "#",
					meta: {
						className: "w-10 text-muted-foreground",
						headerClassName: "w-10",
					},
				}),
				col.display({
					id: "item",
					header: "Hàng hoá",
					cell: ({ row: { original: line } }) => (
						<ItemCell item={line.item} notes={line.notes} />
					),
				}),
				col.display({
					id: "lot",
					header: "Lô",
					cell: ({ row: { original: line } }) => <LotCell lot={line.lot} />,
				}),
				col.display({
					id: "bin",
					header: "Vị trí",
					cell: ({ row: { original: line } }) => <BinCell bin={line.bin} />,
				}),
				col.display({
					id: "delta",
					header: "Chênh lệch",
					meta: {
						className: "text-right",
						headerClassName: "text-right",
					},
					cell: ({ row: { original: line } }) => (
						<DeltaQty
							delta={line.qty_delta_base}
							uom={line.item.base_uom_code}
						/>
					),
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
											title={`Xoá dòng ${line.line_no} (${line.lot.lot_code})?`}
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
		[canEdit, openEdit, removeLineAsync],
	);

	return (
		<Card>
			<CardHeader className="flex flex-row items-start justify-between gap-4">
				<div className="space-y-1.5">
					<CardTitle>Hàng điều chỉnh</CardTitle>
					<CardDescription>
						{adjustment.lines.length} dòng · Số lượng theo đơn vị cơ sở của
						hàng.
					</CardDescription>
				</div>
				{canEdit && (
					<Button variant="outline" onClick={openCreate}>
						<PlusIcon />
						Thêm dòng
					</Button>
				)}
			</CardHeader>
			<CardContent>
				<DataTable
					columns={columns}
					data={adjustment.lines}
					getRowId={(line) => line.id}
					emptyMessage="Chưa có dòng nào."
				/>
			</CardContent>

			<AdjustmentLineDialog
				key={dialog.key}
				open={dialog.open}
				onOpenChange={(open) => {
					dialog.onOpenChange(open);
					if (!open) clearInitialLot();
				}}
				adjustment={adjustment}
				line={dialog.target ?? undefined}
				initialLot={dialog.target ? undefined : initialLot}
			/>
		</Card>
	);
}
