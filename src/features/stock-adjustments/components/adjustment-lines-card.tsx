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
import {
	newRowId,
	notInScanBin,
	type ScanBin,
} from "#/features/scan/rows/rows";
import {
	RowsScannerDialog,
	ScanBinNote,
} from "#/features/scan/rows/rows-scanner-dialog";
import {
	ScanRowCards,
	ScanRowsBar,
	ScanTableRows,
	useNarrowTable,
} from "#/features/scan/rows/scan-row-views";
import type { ScanRowStore } from "#/features/scan/rows/use-scan-rows";
import { ScanButton, wrongKind } from "#/features/scan/scan-button";
import {
	useScannedPackages,
	useScanResolver,
} from "#/features/scan/use-scan-resolver";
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
import {
	type AdjustmentScanRow,
	addAdjustmentScan,
	adjustmentRowInput,
	adjustmentRowMissing,
	placeInScanBin,
} from "../scan-rows";
import { AdjustmentLineDialog } from "./adjustment-line-dialog";
import { adjustmentRowParts } from "./scan-rows";

const col = createDataTableColumns<StockAdjustmentLine>();

export function AdjustmentLinesCard({
	adjustment,
	addLotId,
	onAddLotConsumed,
	scanRows,
}: {
	adjustment: StockAdjustmentDetail;
	addLotId?: string;
	onAddLotConsumed: () => void;
	scanRows: ScanRowStore<AdjustmentScanRow>;
}) {
	const canEdit =
		usePermission("STOCK_ADJUSTMENT_UPDATE") && adjustment.status === "DRAFT";
	const dialog = useDialogState<StockAdjustmentLine>();
	const { openEdit, openCreate } = dialog;
	const { addLine, removeLine } = useAdjustmentMutations(adjustment.id);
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
	const scanned = useScannedPackages(adjustment.id);
	const [scannerOpen, setScannerOpen] = useState(false);
	const [scanBin, setScanBin] = useState<ScanBin>();
	const directions = adjustmentDirections[adjustment.reason_code];
	const { ref: contentRef, narrow } = useNarrowTable();
	const pendingCount = canEdit ? scanRows.rows.length : 0;
	const scanProps = {
		store: scanRows,
		partsOf: adjustmentRowParts({
			store: scanRows,
			savedLines: adjustment.lines,
			directions,
		}),
	};

	const onScan = async (code: string) => {
		const result = await resolveScan(code);
		if (result.kind === "BIN") {
			if (!result.bin.is_usable)
				return {
					tone: "error" as const,
					title: "Vị trí không dùng được",
					text: `Vị trí ${result.code} đang ngừng dùng`,
				};
			setScanBin({ bin: result.bin, code: result.code });
			return {
				tone: "ok" as const,
				text: `Hàng ở vị trí ${result.code} — quét tiếp nhãn thùng / lô`,
			};
		}
		const wrong = wrongKind(result, ["PACKAGE", "LOT"]);
		if (wrong) return wrong;
		const scan = await lotFieldScan(result, {
			queryClient,
			currentBinId: scanBin?.bin.id,
			requireStock: !directions.includes("increase"),
		});
		if (scan.kind !== "lot") return scan.feedback;
		const pkg = scan.prefill.packageCode;
		const inDoc =
			!!pkg &&
			scanned.has(pkg) &&
			adjustment.lines.find((l) => l.lot.id === scan.prefill.lot.id);
		if (inDoc)
			return {
				tone: "warn" as const,
				text: `Thùng ${pkg} đã lưu vào phiếu ở dòng ${inDoc.line_no}, không thêm lần nữa`,
			};
		const placed = placeInScanBin(scan.prefill, scanBin, directions);
		const elsewhere = notInScanBin(placed, scanBin);
		if (elsewhere) return elsewhere;
		const added = addAdjustmentScan(scanRows.latest(), placed, newRowId);
		scanRows.update(() => added.rows);
		return added.feedback;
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
						<ScanButton onClick={() => setScannerOpen(true)} />
						<Button variant="outline" onClick={openCreate}>
							<PlusIcon />
							Thêm dòng
						</Button>
					</div>
				)}
			</CardHeader>
			<CardContent ref={contentRef} className="space-y-4">
				<DataTable
					columns={columns}
					data={adjustment.lines}
					rowProps={rowProps}
					getRowId={(line) => line.id}
					emptyMessage="Chưa có dòng nào."
					extraRows={
						pendingCount > 0 && !narrow
							? (columnIds) => (
									<ScanTableRows
										{...scanProps}
										columnIds={columnIds}
										spanFrom="bin"
									/>
								)
							: undefined
					}
				/>
				{pendingCount > 0 && narrow && <ScanRowCards {...scanProps} />}
				{pendingCount > 0 && (
					<ScanRowsBar
						store={scanRows}
						missingOf={(row) => adjustmentRowMissing(row, directions)}
						saveOne={(row) =>
							addLine.mutateAsync(adjustmentRowInput(row, directions))
						}
						onSaved={(rows) => {
							for (const p of rows.flatMap((x) => x.packages))
								scanned.add(p.code);
						}}
					/>
				)}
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
			{canEdit && (
				<RowsScannerDialog
					open={scannerOpen}
					onOpenChange={setScannerOpen}
					title="Quét hàng điều chỉnh"
					description="Mỗi nhãn thùng / lô thêm một dòng vào bảng, lượng tăng hoặc giảm nhập sau. Lô nằm nhiều chỗ thì quét nhãn vị trí trước."
					toolbar={
						<ScanBinNote
							bin={scanBin}
							label="Hàng ở"
							onClear={() => setScanBin(undefined)}
						/>
					}
					count={pendingCount}
					onScan={onScan}
				/>
			)}
		</Card>
	);
}
