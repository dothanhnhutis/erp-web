import { useQueryClient } from "@tanstack/react-query";
import { ArrowRightIcon, PencilIcon, PlusIcon } from "lucide-react";
import { useMemo, useRef, useState } from "react";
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
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import { lotFieldScan } from "#/features/scan/lot-field-scan";
import type { ScanPrefill } from "#/features/scan/prefill";
import {
	ContinuousScanSwitch,
	ScanButton,
	wrongKind,
} from "#/features/scan/scan-button";
import { ScannerDialog } from "#/features/scan/scanner-dialog";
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
import type { BinOption } from "#/features/warehouse/components/warehouse-comboboxes";
import { useDialogState } from "#/hooks/use-dialog-state";
import { useTransferMutations } from "../hooks";
import { transferKeys } from "../queries";
import { TransferLineDialog, toBinProblem } from "./transfer-line-dialog";

const col = createDataTableColumns<StockTransferLine>();

const toBinMismatch = (line: StockTransferLine) =>
	!transferBinTypesForLotStatus[line.lot.status].includes(line.to_bin.bin_type);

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
	const [continuous, setContinuous] = useState(false);
	const [prefill, setPrefill] = useState<{
		lot: ScanPrefill;
		toBin?: BinOption;
	}>();
	const pending = useRef<{ lot: ScanPrefill; toBin?: BinOption } | null>(null);
	const [pendingLabel, setPendingLabel] = useState<string>();

	const onScan = async (code: string) => {
		const result = await resolveScan(code);
		if (result.kind === "BIN") {
			const current = pending.current;
			if (!current)
				return {
					tone: "error" as const,
					text: "Quét nhãn thùng / lô trước, rồi quét nhãn vị trí đến",
				};
			const problem = toBinProblem(
				current.lot.lot,
				current.lot.from,
				result.bin,
			);
			if (problem) return { tone: "error" as const, text: problem };
			current.toBin = result.bin;
			return { tone: "ok" as const, text: `Vị trí đến ${result.code}` };
		}
		const wrong = wrongKind(result, ["PACKAGE", "LOT"]);
		if (wrong) return wrong;
		const scan = await lotFieldScan(result, { queryClient });
		if (scan.kind !== "lot") return scan.feedback;
		const pkg = scan.prefill.packageCode;
		if (pkg && scanned.has(pkg))
			toast.add({
				type: "warning",
				title: `Thùng ${pkg} đã quét trong phiếu này`,
			});
		pending.current = { lot: scan.prefill };
		setPendingLabel(scan.feedback.text);
		return {
			...scan.feedback,
			text: `${scan.feedback.text} — quét tiếp nhãn vị trí đến (hoặc đóng camera để chọn tay)`,
			keepOpen: true,
		};
	};

	const onScannerOpenChange = (open: boolean) => {
		setScannerOpen(open);
		if (open) return;
		const current = pending.current;
		pending.current = null;
		setPendingLabel(undefined);
		if (!current) return;
		setPrefill(current);
		dialog.openCreate();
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
						<ContinuousScanSwitch
							id={`transfer-scan-${transfer.id}`}
							checked={continuous}
							onCheckedChange={setContinuous}
						/>
						<ScanButton onClick={() => setScannerOpen(true)} />
						<Button variant="outline" onClick={dialog.openCreate}>
							<PlusIcon />
							Thêm dòng
						</Button>
					</div>
				)}
			</CardHeader>
			<CardContent>
				<DataTable
					columns={columns}
					data={transfer.lines}
					rowProps={rowProps}
					getRowId={(line) => line.id}
					emptyMessage="Chưa có dòng nào."
				/>
			</CardContent>

			<TransferLineDialog
				key={dialog.key}
				open={dialog.open}
				onOpenChange={(open) => {
					dialog.onOpenChange(open);
					if (!open) setPrefill(undefined);
				}}
				transfer={transfer}
				line={dialog.target ?? undefined}
				prefill={dialog.target ? undefined : prefill?.lot}
				prefillToBin={dialog.target ? undefined : prefill?.toBin}
				onSaved={() => {
					if (dialog.target || !prefill) return;
					if (prefill.lot.packageCode) scanned.add(prefill.lot.packageCode);
					if (continuous) setScannerOpen(true);
				}}
			/>
			{canEdit && (
				<ScannerDialog
					open={scannerOpen}
					onOpenChange={onScannerOpenChange}
					title="Quét thêm hàng chuyển"
					description={
						pendingLabel
							? `${pendingLabel}. Quét nhãn vị trí đến, hoặc đóng camera để chọn tay.`
							: "Quét nhãn thùng / lô (điền lô, vị trí đi, SL thùng), rồi quét nhãn vị trí đến."
					}
					onScan={onScan}
				/>
			)}
		</Card>
	);
}
