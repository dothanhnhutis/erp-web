import { useQueryClient } from "@tanstack/react-query";
import { PencilIcon, PlusIcon } from "lucide-react";
import { useMemo, useState } from "react";
import globalServices from "#/api/global";
import type {
	StockAdjustmentDetail,
	StockAdjustmentLine,
} from "#/api/stock-adjustment-api";
import {
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { DeleteAction } from "#/components/common/delete-action";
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
import { lotFieldScan } from "#/features/scan/lot-field-scan";
import type { ScanPrefill } from "#/features/scan/prefill";
import {
	ContinuousScanSwitch,
	ScanButton,
	wrongKind,
} from "#/features/scan/scan-button";
import { ScannerDialog } from "#/features/scan/scanner-dialog";
import { useScanResolver } from "#/features/scan/use-scan-resolver";
import {
	BinCell,
	DeltaQty,
	ItemCell,
	LotCell,
} from "#/features/stock-docs/components/line-cells";
import { adjustmentDirections } from "#/features/stock-docs/constants";
import { useInitialLot } from "#/features/stock-docs/use-initial-lot";
import { useDialogState } from "#/hooks/use-dialog-state";
import { useAdjustmentMutations } from "../hooks";
import { adjustmentKeys } from "../queries";
import { AdjustmentLineDialog } from "./adjustment-line-dialog";

const col = createDataTableColumns<StockAdjustmentLine>();

export function AdjustmentLinesCard({
	adjustment,
	addLotId,
	onAddLotConsumed,
}: {
	adjustment: StockAdjustmentDetail;
	addLotId?: string;
	onAddLotConsumed: () => void;
}) {
	const canEdit =
		usePermission("STOCK_ADJUSTMENT_UPDATE") && adjustment.status === "DRAFT";
	const dialog = useDialogState<StockAdjustmentLine>();
	const { openEdit, openCreate } = dialog;
	const { removeLine } = useAdjustmentMutations(adjustment.id);
	const { mutateAsync: removeLineAsync } = removeLine;
	const { canSort, lineNo, rowProps } = useLineSort({
		doc: adjustment,
		queryKey: adjustmentKeys.detail(adjustment.id),
		api: globalServices.stockAdjustment,
		enabled: canEdit,
	});
	const [initialLot, clearInitialLot] = useInitialLot({
		lotId: addLotId,
		enabled: canEdit,
		openCreate,
		onConsumed: onAddLotConsumed,
	});

	const queryClient = useQueryClient();
	const resolveScan = useScanResolver();
	const [scannerOpen, setScannerOpen] = useState(false);
	const [continuous, setContinuous] = useState(false);
	const [prefill, setPrefill] = useState<ScanPrefill>();
	const [scanBin, setScanBin] = useState<{ id: string; code: string }>();

	const onScan = async (code: string) => {
		const result = await resolveScan(code);
		if (result.kind === "BIN") {
			setScanBin({ id: result.bin.id, code: result.code });
			return {
				tone: "ok" as const,
				text: `Ưu tiên vị trí ${result.code} — quét tiếp nhãn thùng / lô`,
				keepOpen: true,
			};
		}
		const wrong = wrongKind(result, ["PACKAGE", "LOT"]);
		if (wrong) return wrong;
		const scan = await lotFieldScan(result, {
			queryClient,
			currentBinId: scanBin?.id,
			requireStock:
				!adjustmentDirections[adjustment.reason_code].includes("increase"),
		});
		if (scan.kind !== "lot") return scan.feedback;
		setPrefill(scan.prefill);
		openCreate();
		return scan.feedback;
	};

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
		[canEdit, openEdit, removeLineAsync, lineNo],
	);

	return (
		<Card>
			<CardHeader className="flex flex-row items-start justify-between gap-4">
				<div className="space-y-1.5">
					<CardTitle>Hàng điều chỉnh</CardTitle>
					<CardDescription>
						{adjustment.lines.length} dòng · Số lượng theo đơn vị cơ sở của
						hàng.
						{canSort && <SortHint />}
					</CardDescription>
				</div>
				{canEdit && (
					<div className="flex flex-wrap items-center justify-end gap-2">
						<ContinuousScanSwitch
							id={`adjustment-scan-${adjustment.id}`}
							checked={continuous}
							onCheckedChange={setContinuous}
						/>
						<ScanButton onClick={() => setScannerOpen(true)} />
						<Button variant="outline" onClick={openCreate}>
							<PlusIcon />
							Thêm dòng
						</Button>
					</div>
				)}
			</CardHeader>
			<CardContent>
				<DataTable
					columns={columns}
					data={adjustment.lines}
					rowProps={rowProps}
					getRowId={(line) => line.id}
					emptyMessage="Chưa có dòng nào."
				/>
			</CardContent>

			<AdjustmentLineDialog
				key={dialog.key}
				open={dialog.open}
				onOpenChange={(open) => {
					dialog.onOpenChange(open);
					if (!open) {
						clearInitialLot();
						setPrefill(undefined);
					}
				}}
				adjustment={adjustment}
				line={dialog.target ?? undefined}
				initialLot={dialog.target ? undefined : initialLot}
				prefill={dialog.target ? undefined : prefill}
				onSaved={() => {
					if (!dialog.target && prefill && continuous) setScannerOpen(true);
				}}
			/>
			{canEdit && (
				<ScannerDialog
					open={scannerOpen}
					onOpenChange={setScannerOpen}
					title="Quét thêm hàng điều chỉnh"
					description={
						scanBin
							? `Đang ưu tiên vị trí ${scanBin.code}. Quét nhãn thùng / lô để thêm dòng.`
							: "Quét nhãn thùng / lô để thêm dòng (quét nhãn vị trí trước nếu lô nằm nhiều chỗ)."
					}
					onScan={onScan}
				/>
			)}
		</Card>
	);
}
