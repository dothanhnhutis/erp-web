import { ArrowRightIcon, PencilIcon, PlusIcon } from "lucide-react";
import { useMemo } from "react";
import type {
	StockTransferDetail,
	StockTransferLine,
} from "#/api/stock-transfer-api";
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
	ItemCell,
	LotCell,
	QtyCell,
} from "#/features/stock-docs/components/line-cells";
import { transferBinTypesForLotStatus } from "#/features/stock-docs/constants";
import { useDialogState } from "#/hooks/use-dialog-state";
import { useTransferMutations } from "../hooks";
import { TransferLineDialog } from "./transfer-line-dialog";

const col = createDataTableColumns<StockTransferLine>();

/** Dòng đã không còn hợp luật vị trí đến (vd lô đổi trạng thái QC sau khi thêm dòng) */
const toBinMismatch = (line: StockTransferLine) =>
	!transferBinTypesForLotStatus[line.lot.status].includes(line.to_bin.bin_type);

/** Dòng chuyển kho. Chỉ phiếu nháp thêm / sửa / xoá được dòng */
export function TransferLinesCard({
	transfer,
}: {
	transfer: StockTransferDetail;
}) {
	const isDraft = transfer.status === "DRAFT";
	const canEdit = usePermission("STOCK_TRANSFER_UPDATE") && isDraft;
	const dialog = useDialogState<StockTransferLine>();
	const { openEdit } = dialog;
	const { removeLine } = useTransferMutations(transfer.id);
	const { mutateAsync: removeLineAsync } = removeLine;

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
					id: "from",
					header: "Vị trí đi",
					cell: ({ row: { original: line } }) => (
						<BinCell bin={line.from_bin} />
					),
				}),
				col.display({
					id: "arrow",
					header: "",
					meta: { className: "w-6 px-0 text-muted-foreground" },
					cell: () => <ArrowRightIcon className="size-4" />,
				}),
				col.display({
					id: "to",
					header: "Vị trí đến",
					cell: ({ row: { original: line } }) => (
						<div>
							<BinCell bin={line.to_bin} />
							{isDraft && toBinMismatch(line) && (
								<div className="text-xs text-destructive">
									Không hợp trạng thái QC hiện tại của lô
								</div>
							)}
						</div>
					),
				}),
				col.display({
					id: "qty",
					header: "Số lượng",
					meta: {
						className: "text-right whitespace-nowrap",
						headerClassName: "text-right",
					},
					cell: ({ row: { original: line } }) => (
						<QtyCell
							qty={line.qty}
							uomCode={line.uom_code}
							qtyBase={line.qty_base}
							baseUomCode={line.item.base_uom_code}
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
		[canEdit, isDraft, openEdit, removeLineAsync],
	);

	return (
		<Card>
			<CardHeader className="flex flex-row items-start justify-between gap-4">
				<div className="space-y-1.5">
					<CardTitle>Hàng chuyển</CardTitle>
					<CardDescription>
						{transfer.lines.length} dòng
						{isDraft &&
							" · Tồn và luật vị trí được kiểm lại khi ghi sổ theo trạng thái lô lúc đó."}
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
					data={transfer.lines}
					getRowId={(line) => line.id}
					emptyMessage="Chưa có dòng nào."
				/>
			</CardContent>

			<TransferLineDialog
				key={dialog.key}
				open={dialog.open}
				onOpenChange={dialog.onOpenChange}
				transfer={transfer}
				line={dialog.target ?? undefined}
			/>
		</Card>
	);
}
