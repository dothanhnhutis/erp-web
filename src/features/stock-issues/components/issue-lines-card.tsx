import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
	CheckIcon,
	ClockAlertIcon,
	ListChecksIcon,
	PencilIcon,
	PlusIcon,
	ScaleIcon,
} from "lucide-react";
import { useMemo, useState } from "react";
import globalServices from "#/api/global";
import type { ProductionOrderDetail } from "#/api/production-order-api";
import type { SalesOrderDetail } from "#/api/sales-order-api";
import type { StockIssueDetail, StockIssueLine } from "#/api/stock-issue-api";
import { ConfirmDialog } from "#/components/common/confirm-dialog";
import {
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { DeleteAction } from "#/components/common/delete-action";
import { LoadError } from "#/components/common/load-error";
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
import { authQueryOptions } from "#/features/auth/queries";
import { useOperationMode } from "#/features/operation-mode/queries";
import { deliveryRows, soLineForItem } from "#/features/sales-orders/delivery";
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
import { issueLotRules, issueStrict } from "#/features/stock-docs/constants";
import { useInitialLot } from "#/features/stock-docs/use-initial-lot";
import { useDialogState } from "#/hooks/use-dialog-state";
import { getErrorMessage } from "#/lib/form-errors";
import { formatDateTime, formatNumber, userName } from "#/lib/format";
import { runAction } from "#/lib/run-action";
import { cn } from "#/lib/utils";
import { useIssueMutations } from "../hooks";
import { issueKeys } from "../queries";
import { notInFormula, notInSalesOrder, orderForScan } from "../scan-check";
import { addScan, materialsForItem, type ScanContext } from "../scan-rows";
import { filledQty } from "../substitute";
import type { ScanRowStore } from "../use-scan-rows";
import { IssueLineDialog } from "./issue-line-dialog";
import { IssueMaterialsDialog } from "./issue-materials-dialog";
import { IssueOrderLinesDialog } from "./issue-order-lines-dialog";
import { LineSubstituteNote } from "./line-substitute";
import {
	focusMissingQty,
	ScanRowCards,
	ScanRowsBar,
	ScanTableRows,
	useNarrowTable,
} from "./scan-rows";
import { WeighDialog, weighDiff } from "./weigh-dialog";

const col = createDataTableColumns<StockIssueLine>();

export function IssueLinesCard({
	issue,
	order,
	orderError,
	salesOrder,
	salesOrderProblem,
	onRetrySalesOrder,
	addLotId,
	onAddLotConsumed,
	scanRows,
}: {
	issue: StockIssueDetail;
	order?: ProductionOrderDetail;
	orderError?: unknown;
	salesOrder?: SalesOrderDetail;
	salesOrderProblem?: string;
	onRetrySalesOrder?: () => void;
	addLotId?: string;
	onAddLotConsumed: () => void;
	scanRows: ScanRowStore;
}) {
	const isDraft = issue.status === "DRAFT";
	const canUpdate = usePermission("STOCK_ISSUE_UPDATE");
	const canEdit = canUpdate && isDraft;
	const canWeigh = usePermission("STOCK_ISSUE_WEIGH");
	const canViewOrder = usePermission("PRODUCTION_ORDER_VIEW");
	const canAllowExpired = usePermission("LOT_EXPIRED_USE") && isDraft;
	const canAllowSubstitute = usePermission("BOM_APPROVE") && isDraft;
	const { mode, isBasic } = useOperationMode();
	const askExpired = isDraft && isBasic && issue.issue_type === "PRODUCTION";
	const { data: me } = useQuery(authQueryOptions);
	const weighing =
		issue.issue_type === "PRODUCTION" && order?.production_type !== "PACKAGING";
	const dialog = useDialogState<StockIssueLine>();
	const weighDialog = useDialogState<StockIssueLine>();
	const expiredDialog = useDialogState<StockIssueLine>();
	const substituteDialog = useDialogState<StockIssueLine>();
	const [materialsOpen, setMaterialsOpen] = useState(false);
	const [orderLinesOpen, setOrderLinesOpen] = useState(false);
	const waitingOrder = !!issue.sales_order && !salesOrder;
	const orderDone =
		!!salesOrder &&
		deliveryRows(salesOrder.lines, {}, issue.lines).length === 0;
	const { openEdit, openCreate } = dialog;
	const { removeLine, verifyLine, allowExpiredLine, allowSubstituteLine } =
		useIssueMutations(issue.id);
	const { mutateAsync: removeLineAsync } = removeLine;
	const { canSort, lineNo, rowProps } = useLineSort({
		doc: issue,
		queryKey: issueKeys.detail(issue.id),
		api: globalServices.stockIssue,
		enabled: canEdit,
	});
	const { mutateAsync: verifyAsync, isPending: verifying } = verifyLine;
	const [initialLot, clearInitialLot] = useInitialLot({
		lotId: addLotId,
		enabled: canEdit && !waitingOrder,
		openCreate,
		onConsumed: onAddLotConsumed,
	});
	const orderLineNos = useMemo(
		() =>
			new Map((salesOrder?.lines ?? []).map((l) => [l.id, `#${l.line_no}`])),
		[salesOrder],
	);
	const materialNames = useMemo(
		() =>
			new Map(
				(order?.materials ?? []).map((m) => [
					m.id,
					`${m.phase_code ? `[${m.phase_code}] ` : ""}#${m.line_no}`,
				]),
			),
		[order],
	);

	const queryClient = useQueryClient();
	const resolveScan = useScanResolver();
	const scanned = useScannedPackages(issue.id);
	const [scannerOpen, setScannerOpen] = useState(false);
	const [continuous, setContinuous] = useState(false);
	const [prefill, setPrefill] = useState<ScanPrefill>();
	const [scanBin, setScanBin] = useState<{ id: string; code: string }>();

	const { ref: contentRef, narrow } = useNarrowTable();
	const scanCtx: ScanContext = {
		production: issue.issue_type === "PRODUCTION",
		order,
		salesOrder,
		lines: issue.lines,
	};
	const pendingCount = canEdit ? scanRows.rows.length : 0;
	const scanProps = {
		store: scanRows,
		ctx: scanCtx,
		issueStrictBin: issueStrict(issue.issue_type),
	};

	const onScan = async (code: string) => {
		const result = await resolveScan(code);
		if (result.kind === "BIN") {
			setScanBin({ id: result.bin.id, code: result.code });
			return {
				tone: "ok" as const,
				text: `Lấy hàng ở vị trí ${result.code} — quét tiếp nhãn thùng / lô`,
				keepOpen: true,
			};
		}
		const wrong = wrongKind(result, ["PACKAGE", "LOT"]);
		if (wrong) return wrong;
		const scan = await lotFieldScan(result, {
			queryClient,
			currentBinId: scanBin?.id,
			allowedBinTypes: issueStrict(issue.issue_type)
				? ["PRESERVATION"]
				: undefined,
			...issueLotRules(issue.issue_type, mode),
		});
		if (scan.kind !== "lot") return scan.feedback;
		const { lot } = scan.prefill;
		const checked = await orderForScan(queryClient, issue, order, canViewOrder);
		if (checked.problem) return checked.problem;
		const foreign = checked.order && notInFormula(checked.order, lot);
		if (foreign) return foreign;
		if (salesOrder && !soLineForItem(salesOrder.lines, lot.item.id))
			return notInSalesOrder(salesOrder, lot);
		const pkg = scan.prefill.packageCode;
		if (continuous) {
			const ctx = { ...scanCtx, order: checked.order };
			const inIssue =
				!!pkg &&
				scanned.has(pkg) &&
				materialsForItem(ctx.order, lot.item.id).length <= 1 &&
				issue.lines.find((l) => l.lot.id === lot.id);
			if (inIssue)
				return {
					tone: "warn" as const,
					text: `Thùng ${pkg} đã lưu vào phiếu ở dòng ${inIssue.line_no}, không thêm lần nữa`,
				};
			const added = addScan(
				scanRows.latest(),
				scan.prefill,
				ctx,
				() => `${Date.now()}-${Math.random().toString(36).slice(2)}`,
			);
			scanRows.update(() => added.rows);
			return added.feedback;
		}
		if (pkg && scanned.has(pkg))
			toast.add({
				type: "warning",
				title: `Thùng ${pkg} đã quét trong phiếu này`,
				description: "Kiểm tra lại trước khi thêm dòng.",
			});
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
						<div>
							<ItemCell item={line.item} notes={line.notes} />
							{line.material_id && materialNames.has(line.material_id) && (
								<div className="text-xs text-muted-foreground">
									Định mức {materialNames.get(line.material_id)}
								</div>
							)}
							<LineSubstituteNote
								line={line}
								isDraft={isDraft}
								canAllow={canAllowSubstitute}
								onAllow={() => substituteDialog.openEdit(line)}
							/>
							{line.sales_order_line_id &&
								orderLineNos.has(line.sales_order_line_id) && (
									<div className="text-xs text-muted-foreground">
										Dòng đơn bán {orderLineNos.get(line.sales_order_line_id)}
									</div>
								)}
						</div>
					),
				}),
				col.display({
					id: "lot",
					header: "Lô",
					cell: ({ row: { original: line } }) => (
						<div className="space-y-1">
							<LotCell lot={line.lot} />
							{line.expired_use ? (
								<div className="max-w-56 text-xs text-amber-700 dark:text-amber-400">
									<div className="font-medium">Đã cho dùng lô hết hạn</div>
									<div>{line.expired_use.reason}</div>
									<div className="text-muted-foreground">
										{userName(line.expired_use.allowed_by)} ·{" "}
										{formatDateTime(line.expired_use.allowed_at)}
									</div>
								</div>
							) : (
								askExpired &&
								line.needs_expired_use &&
								(canAllowExpired ? (
									<Button
										variant="outline"
										size="sm"
										onClick={() => expiredDialog.openEdit(line)}
									>
										<ClockAlertIcon />
										Cho dùng lô hết hạn
									</Button>
								) : (
									<div className="text-xs text-destructive">
										Chờ người được phép cho dùng
									</div>
								))
							)}
						</div>
					),
				}),
				col.display({
					id: "bin",
					header: "Vị trí",
					cell: ({ row: { original: line } }) => <BinCell bin={line.bin} />,
				}),
				col.display({
					id: "qty",
					header: weighing ? "Theo công thức" : "Số lượng",
					meta: {
						className: "text-right whitespace-nowrap",
						headerClassName: "text-right",
					},
					cell: ({ row: { original: line } }) =>
						weighing ? (
							<span className="tabular-nums">
								{formatNumber(line.planned_qty)} {line.uom_code}
							</span>
						) : (
							<QtyCell
								qty={line.qty}
								uomCode={line.uom_code}
								qtyBase={line.qty_base}
								baseUomCode={line.item.base_uom_code}
							/>
						),
				}),
				...(weighing
					? [
							col.display({
								id: "weighed",
								header: "Cân thực tế",
								meta: { className: "whitespace-nowrap" },
								cell: ({ row: { original: line } }) => {
									const canWeighLine = canWeigh && isDraft;
									if (!line.weighed_by)
										return canWeighLine ? (
											<Button
												variant="outline"
												size="sm"
												onClick={() => weighDialog.openEdit(line)}
											>
												<ScaleIcon />
												Nhập số cân
											</Button>
										) : (
											<span className="text-xs text-muted-foreground">
												Chưa cân
											</span>
										);
									const diff = weighDiff(line);
									return (
										<div className="text-xs">
											<div className="flex items-center gap-1">
												<span className="text-sm font-medium tabular-nums">
													{formatNumber(line.qty)} {line.uom_code}
												</span>
												{canWeighLine && (
													<Button
														variant="ghost"
														size="icon-xs"
														aria-label={`Cân lại dòng ${line.line_no}`}
														title="Cân lại (xoá xác nhận)"
														onClick={() => weighDialog.openEdit(line)}
													>
														<PencilIcon />
													</Button>
												)}
											</div>
											<div
												className={cn(
													diff.tone === "none" && "text-muted-foreground",
													diff.tone === "over" &&
														"text-amber-700 dark:text-amber-400",
													diff.tone === "under" &&
														"text-sky-700 dark:text-sky-400",
												)}
											>
												{diff.text}
											</div>
											<div className="text-muted-foreground">
												{userName(line.weighed_by)} ·{" "}
												{formatDateTime(line.weighed_at)}
											</div>
										</div>
									);
								},
							}),
							col.display({
								id: "verify",
								header: "Xác nhận cân",
								cell: ({ row: { original: line } }) => {
									if (line.verified_by && line.verified_at)
										return (
											<div className="text-xs whitespace-nowrap">
												<div className="font-medium text-emerald-700 dark:text-emerald-400">
													Đã xác nhận
												</div>
												<div className="text-muted-foreground">
													{userName(line.verified_by)} ·{" "}
													{formatDateTime(line.verified_at)}
												</div>
											</div>
										);
									if (!line.weighed_by)
										return (
											<span className="text-xs text-muted-foreground">
												Chờ cân
											</span>
										);
									const isWeigher = me?.id === line.weighed_by.id;
									return canWeigh && isDraft ? (
										<Button
											variant="outline"
											size="sm"
											disabled={isWeigher || verifying}
											title={
												isWeigher
													? "Người xác nhận phải khác người cân"
													: undefined
											}
											onClick={async () => {
												try {
													await verifyAsync(line.id);
													toast.add({
														type: "success",
														title: `Đã xác nhận cân dòng ${line.line_no}`,
													});
												} catch (error) {
													toast.add({
														type: "error",
														title: getErrorMessage(error),
													});
												}
											}}
										>
											<CheckIcon />
											Xác nhận cân
										</Button>
									) : (
										<span className="text-xs text-muted-foreground">
											Chưa xác nhận
										</span>
									);
								},
							}),
						]
					: []),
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
		[
			askExpired,
			canAllowExpired,
			expiredDialog.openEdit,
			canAllowSubstitute,
			substituteDialog.openEdit,
			canEdit,
			canWeigh,
			isDraft,
			me?.id,
			materialNames,
			orderLineNos,
			openEdit,
			removeLineAsync,
			lineNo,
			weighing,
			weighDialog.openEdit,
			verifyAsync,
			verifying,
		],
	);

	return (
		<Card>
			<CardHeader className="flex flex-row items-start justify-between gap-4">
				<div className="space-y-1.5">
					<CardTitle>Hàng xuất</CardTitle>
					<CardDescription>
						{issue.lines.length} dòng
						{weighing &&
							isDraft &&
							" · Lệnh pha chế: sản xuất nhập số cân thực tế từng dòng, một người khác xác nhận cân trước khi kho ghi sổ."}
						{canSort && <SortHint />}
					</CardDescription>
				</div>
				{canEdit && (
					<div className="flex flex-wrap items-center justify-end gap-2">
						<ContinuousScanSwitch
							id={`issue-scan-${issue.id}`}
							checked={continuous}
							onCheckedChange={setContinuous}
						/>
						<ScanButton
							disabled={waitingOrder}
							onClick={() => setScannerOpen(true)}
						/>
						{salesOrder && (
							<Button
								variant="outline"
								disabled={orderDone}
								title={
									orderDone
										? "Phiếu đã có đủ hàng cho phần còn phải giao"
										: undefined
								}
								onClick={() => setOrderLinesOpen(true)}
							>
								<ListChecksIcon />
								Thêm từ đơn bán
							</Button>
						)}
						{order && (
							<Button variant="outline" onClick={() => setMaterialsOpen(true)}>
								<ListChecksIcon />
								Thêm từ định mức
							</Button>
						)}
						<Button
							variant="outline"
							disabled={waitingOrder}
							onClick={openCreate}
						>
							<PlusIcon />
							Thêm dòng
						</Button>
					</div>
				)}
			</CardHeader>
			<CardContent ref={contentRef} className="space-y-4">
				{canEdit && waitingOrder && salesOrderProblem && (
					<LoadError
						error={undefined}
						fallback={salesOrderProblem}
						onRetry={onRetrySalesOrder}
					/>
				)}
				<DataTable
					columns={columns}
					data={issue.lines}
					rowProps={rowProps}
					getRowId={(line) => line.id}
					emptyMessage="Chưa có dòng nào."
					extraRows={
						pendingCount > 0 && !narrow
							? (columnIds) => (
									<ScanTableRows {...scanProps} columnIds={columnIds} />
								)
							: undefined
					}
				/>
				{pendingCount > 0 && narrow && <ScanRowCards {...scanProps} />}
				{pendingCount > 0 && (
					<ScanRowsBar
						issueId={issue.id}
						store={scanRows}
						ctx={scanCtx}
						onSaved={(rows) => {
							for (const p of rows.flatMap((x) => x.packages))
								scanned.add(p.code);
						}}
					/>
				)}
			</CardContent>

			<IssueLineDialog
				key={dialog.key}
				open={dialog.open}
				onOpenChange={(open) => {
					dialog.onOpenChange(open);
					if (!open) {
						clearInitialLot();
						setPrefill(undefined);
					}
				}}
				issue={issue}
				line={dialog.target ?? undefined}
				order={order}
				orderError={orderError}
				salesOrder={salesOrder}
				initialLot={dialog.target ? undefined : initialLot}
				prefill={dialog.target ? undefined : prefill}
				onSaved={() => {
					if (dialog.target || !prefill) return;
					if (prefill.packageCode) scanned.add(prefill.packageCode);
				}}
			/>
			{canEdit && (
				<ScannerDialog
					open={scannerOpen}
					onOpenChange={setScannerOpen}
					mode={continuous ? "multi" : "single"}
					title={continuous ? "Quét liên tục hàng xuất" : "Quét thêm hàng xuất"}
					finalFocus={continuous ? focusMissingQty : undefined}
					footer={
						continuous && (
							<div className="flex items-center justify-between gap-3">
								<span className="text-sm">
									Đã quét <b>{pendingCount}</b> dòng chờ lưu
								</span>
								<Button onClick={() => setScannerOpen(false)}>
									<CheckIcon />
									Xong
								</Button>
							</div>
						)
					}
					description={
						continuous
							? `${scanBin ? `Đang lấy ở vị trí ${scanBin.code}. ` : ""}Mỗi nhãn thùng / lô thêm một dòng vào bảng, số lượng nhập sau.${scanBin ? "" : " Lô nằm nhiều chỗ thì quét nhãn vị trí trước."}`
							: scanBin
								? `Đang ưu tiên vị trí ${scanBin.code}. Quét nhãn thùng / lô để thêm dòng; quét nhãn vị trí khác để đổi.`
								: "Quét nhãn thùng / lô để thêm dòng (quét nhãn vị trí trước nếu muốn lấy ở vị trí đó)."
					}
					onScan={onScan}
				/>
			)}
			{canEdit && order && (
				<IssueMaterialsDialog
					key={`m-${materialsOpen}`}
					open={materialsOpen}
					onOpenChange={setMaterialsOpen}
					issue={issue}
					order={order}
				/>
			)}
			{canEdit && salesOrder && (
				<IssueOrderLinesDialog
					key={`o-${orderLinesOpen}`}
					open={orderLinesOpen}
					onOpenChange={setOrderLinesOpen}
					issue={issue}
					order={salesOrder}
				/>
			)}
			{expiredDialog.target && (
				<ConfirmDialog
					key={`x-${expiredDialog.key}`}
					open={expiredDialog.open}
					onOpenChange={expiredDialog.onOpenChange}
					title={`Cho dùng lô ${expiredDialog.target.lot.lot_code}?`}
					description="Lô vẫn mang nhãn hết hạn. Mẻ dùng lô này được đánh dấu và chưa bán được cho tới khi có kết quả kiểm nghiệm đạt, hoặc lô được đánh giá lại đạt."
					confirmLabel="Cho dùng"
					reason="required"
					reasonLabel="Lý do cho dùng"
					onConfirm={(reason) => {
						const lineId = expiredDialog.target?.id;
						if (!lineId) return;
						return runAction(
							() => allowExpiredLine.mutateAsync({ lineId, reason }),
							"Đã cho dùng lô hết hạn",
						);
					}}
				/>
			)}
			{substituteDialog.target?.substitute && (
				<ConfirmDialog
					key={`s-${substituteDialog.key}`}
					open={substituteDialog.open}
					onOpenChange={substituteDialog.onOpenChange}
					title="Cho dùng nguyên liệu thay thế?"
					description={`Dùng ${formatNumber(substituteDialog.target.qty)} ${substituteDialog.target.uom_code} ${substituteDialog.target.item.name} (lô ${substituteDialog.target.lot.lot_code}) thay cho ${formatNumber(filledQty(substituteDialog.target))} ${substituteDialog.target.substitute.for_uom_code} ${substituteDialog.target.substitute.for_item_name}. Lý do: ${substituteDialog.target.substitute.reason}. Chỉ áp dụng cho mẻ này, công thức gốc không đổi.`}
					confirmLabel="Cho dùng thay thế"
					cancelLabel="Đóng"
					onConfirm={() => {
						const lineId = substituteDialog.target?.id;
						if (!lineId) return;
						return runAction(
							() => allowSubstituteLine.mutateAsync(lineId),
							"Đã cho dùng nguyên liệu thay thế",
						);
					}}
				/>
			)}
			{weighDialog.target && (
				<WeighDialog
					key={`w-${weighDialog.key}`}
					open={weighDialog.open}
					onOpenChange={weighDialog.onOpenChange}
					issueId={issue.id}
					line={weighDialog.target}
				/>
			)}
		</Card>
	);
}
