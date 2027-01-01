import { useQueryClient } from "@tanstack/react-query";
import { ArrowRightIcon, PencilIcon, PlusIcon } from "lucide-react";
import { useMemo, useState } from "react";
import globalServices from "#/api/global";
import type {
	StockTransferDetail,
	StockTransferLine,
} from "#/api/stock-transfer-api";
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
	ItemCell,
	LotCell,
	QtyCell,
} from "#/features/stock-docs/components/line-cells";
import { transferBinTypesForLotStatus } from "#/features/stock-docs/constants";
import { useDialogState } from "#/hooks/use-dialog-state";
import { useTransferMutations } from "../hooks";
import { transferKeys } from "../queries";
import {
	addTransferScan,
	applyToBin,
	type TransferScanRow,
	transferRowInput,
	transferRowMissing,
} from "../scan-rows";
import { transferRowParts } from "./scan-rows";
import { TransferLineDialog } from "./transfer-line-dialog";

const col = createDataTableColumns<StockTransferLine>();

const toBinMismatch = (line: StockTransferLine) =>
	!transferBinTypesForLotStatus[line.lot.status].includes(line.to_bin.bin_type);

export function TransferLinesCard({
	transfer,
	scanRows,
}: {
	transfer: StockTransferDetail;
	scanRows: ScanRowStore<TransferScanRow>;
}) {
	const isDraft = transfer.status === "DRAFT";
	const canEdit = usePermission("STOCK_TRANSFER_UPDATE") && isDraft;
	const dialog = useDialogState<StockTransferLine>();
	const { openEdit } = dialog;
	const { addLine, removeLine } = useTransferMutations(transfer.id);
	const { mutateAsync: removeLineAsync } = removeLine;
	const { canSort, lineNo, rowProps } = useLineSort({
		doc: transfer,
		queryKey: transferKeys.detail(transfer.id),
		api: globalServices.stockTransfer,
		enabled: canEdit,
	});

	const queryClient = useQueryClient();
	const resolveScan = useScanResolver();
	const scanned = useScannedPackages(transfer.id);
	const [scannerOpen, setScannerOpen] = useState(false);
	const [scanBin, setScanBin] = useState<ScanBin>();
	const [binMeans, setBinMeans] = useState<"from" | "to">("from");
	const { ref: contentRef, narrow } = useNarrowTable();
	const pendingCount = canEdit ? scanRows.rows.length : 0;
	const scanProps = {
		store: scanRows,
		partsOf: transferRowParts({
			store: scanRows,
			savedLines: transfer.lines,
		}),
	};

	const onScan = async (code: string) => {
		const result = await resolveScan(code);
		if (result.kind === "BIN") {
			if (binMeans === "from") {
				setScanBin({ bin: result.bin, code: result.code });
				return {
					tone: "ok" as const,
					text: `Lấy hàng ở ${result.code} — quét tiếp nhãn thùng / lô`,
				};
			}
			const applied = applyToBin(scanRows.latest(), {
				bin: result.bin,
				code: result.code,
			});
			scanRows.update(() => applied.rows);
			if (applied.rows.every((r) => r.to)) setBinMeans("from");
			return applied.feedback;
		}
		const wrong = wrongKind(result, ["PACKAGE", "LOT"]);
		if (wrong) return wrong;
		const scan = await lotFieldScan(result, {
			queryClient,
			currentBinId: scanBin?.bin.id,
		});
		if (scan.kind !== "lot") return scan.feedback;
		const pkg = scan.prefill.packageCode;
		const inDoc =
			!!pkg &&
			scanned.has(pkg) &&
			transfer.lines.find((l) => l.lot.id === scan.prefill.lot.id);
		if (inDoc)
			return {
				tone: "warn" as const,
				text: `Thùng ${pkg} đã lưu vào phiếu ở dòng ${inDoc.line_no}, không thêm lần nữa`,
			};
		const elsewhere = notInScanBin(scan.prefill, scanBin);
		if (elsewhere) return elsewhere;
		const added = addTransferScan(scanRows.latest(), scan.prefill, newRowId);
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
		[canEdit, isDraft, openEdit, removeLineAsync, lineNo],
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
						{canSort && <SortHint />}
					</CardDescription>
				</div>
				{canEdit && (
					<div className="flex flex-wrap items-center justify-end gap-2">
						<ScanButton onClick={() => setScannerOpen(true)} />
						<Button variant="outline" onClick={dialog.openCreate}>
							<PlusIcon />
							Thêm dòng
						</Button>
					</div>
				)}
			</CardHeader>
			<CardContent ref={contentRef} className="space-y-4">
				<DataTable
					columns={columns}
					data={transfer.lines}
					rowProps={rowProps}
					getRowId={(line) => line.id}
					emptyMessage="Chưa có dòng nào."
					extraRows={
						pendingCount > 0 && !narrow
							? (columnIds) => (
									<ScanTableRows
										{...scanProps}
										columnIds={columnIds}
										spanFrom="from"
									/>
								)
							: undefined
					}
				/>
				{pendingCount > 0 && narrow && <ScanRowCards {...scanProps} />}
				{pendingCount > 0 && (
					<ScanRowsBar
						store={scanRows}
						missingOf={transferRowMissing}
						saveOne={(row) => addLine.mutateAsync(transferRowInput(row))}
						onSaved={(rows) => {
							for (const p of rows.flatMap((x) => x.packages))
								scanned.add(p.code);
						}}
					/>
				)}
			</CardContent>

			<TransferLineDialog
				key={dialog.key}
				open={dialog.open}
				onOpenChange={dialog.onOpenChange}
				transfer={transfer}
				line={dialog.target ?? undefined}
			/>
			{canEdit && (
				<RowsScannerDialog
					open={scannerOpen}
					onOpenChange={setScannerOpen}
					title="Quét hàng chuyển"
					description="Quét nhãn thùng / lô ở nơi lấy, rồi bấm “Nơi đến” và quét nhãn vị trí mới. Nơi đến được điền cho mọi dòng còn trống."
					toolbar={
						<div className="space-y-2">
							<div className="space-y-1">
								<div className="text-xs text-muted-foreground">
									Nhãn vị trí sắp quét là:
								</div>
								<fieldset
									className="grid grid-cols-2 gap-2"
									aria-label="Nhãn vị trí sắp quét là"
								>
									{(["from", "to"] as const).map((kind) => (
										<Button
											key={kind}
											type="button"
											variant={binMeans === kind ? "default" : "outline"}
											aria-pressed={binMeans === kind}
											onClick={() => setBinMeans(kind)}
										>
											{kind === "from" ? "Nơi lấy" : "Nơi đến"}
										</Button>
									))}
								</fieldset>
							</div>
							<ScanBinNote
								bin={scanBin}
								label="Đang lấy ở"
								onClear={() => setScanBin(undefined)}
							/>
						</div>
					}
					count={pendingCount}
					onScan={onScan}
				/>
			)}
		</Card>
	);
}
