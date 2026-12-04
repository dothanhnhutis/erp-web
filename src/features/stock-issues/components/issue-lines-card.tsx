import { useQuery } from "@tanstack/react-query";
import { PencilIcon, PlusIcon, ScaleIcon } from "lucide-react";
import { useMemo } from "react";
import type { ProductionOrderDetail } from "#/api/production-order-api";
import type { StockIssueDetail, StockIssueLine } from "#/api/stock-issue-api";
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
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import { authQueryOptions } from "#/features/auth/queries";
import {
	BinCell,
	ItemCell,
	LotCell,
	QtyCell,
} from "#/features/stock-docs/components/line-cells";
import { useInitialLot } from "#/features/stock-docs/use-initial-lot";
import { useDialogState } from "#/hooks/use-dialog-state";
import { getErrorMessage } from "#/lib/form-errors";
import { formatDateTime } from "#/lib/format";
import { useIssueMutations } from "../hooks";
import { IssueLineDialog } from "./issue-line-dialog";

const col = createDataTableColumns<StockIssueLine>();

/**
 * Dòng xuất kho. Chỉ phiếu nháp thêm / sửa / xoá được dòng.
 * Xuất sản xuất có cột kiểm cân: người kiểm (khác người lập phiếu) xác nhận từng dòng; lệnh pha
 * chế phải kiểm đủ mới ghi sổ được.
 */
export function IssueLinesCard({
	issue,
	order,
	orderError,
	addLotId,
	onAddLotConsumed,
}: {
	issue: StockIssueDetail;
	order?: ProductionOrderDetail;
	orderError?: unknown;
	addLotId?: string;
	onAddLotConsumed: () => void;
}) {
	const isDraft = issue.status === "DRAFT";
	const canUpdate = usePermission("STOCK_ISSUE_UPDATE");
	const canEdit = canUpdate && isDraft;
	const { data: me } = useQuery(authQueryOptions);
	const isCreator = me?.id === issue.created_by.id;
	const showVerify = issue.issue_type === "PRODUCTION";
	const dialog = useDialogState<StockIssueLine>();
	const { openEdit, openCreate } = dialog;
	const { removeLine, verifyLine } = useIssueMutations(issue.id);
	const { mutateAsync: removeLineAsync } = removeLine;
	const { mutateAsync: verifyAsync, isPending: verifying } = verifyLine;
	const [initialLot, clearInitialLot] = useInitialLot({
		lotId: addLotId,
		enabled: canEdit,
		openCreate,
		onConsumed: onAddLotConsumed,
	});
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
						<div>
							<ItemCell item={line.item} notes={line.notes} />
							{line.material_id && materialNames.has(line.material_id) && (
								<div className="text-xs text-muted-foreground">
									Định mức {materialNames.get(line.material_id)}
								</div>
							)}
						</div>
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
				...(showVerify
					? [
							col.display({
								id: "verify",
								header: "Kiểm cân",
								cell: ({ row: { original: line } }) =>
									line.verified_by && line.verified_at ? (
										<div className="text-xs whitespace-nowrap">
											<div className="font-medium text-emerald-700 dark:text-emerald-400">
												Đã kiểm
											</div>
											<div className="text-muted-foreground">
												{line.verified_by.username ?? line.verified_by.email} ·{" "}
												{formatDateTime(line.verified_at)}
											</div>
										</div>
									) : canEdit ? (
										<Button
											variant="outline"
											size="sm"
											disabled={isCreator || verifying}
											title={
												isCreator
													? "Người kiểm cân phải khác người lập phiếu"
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
											<ScaleIcon />
											Xác nhận cân
										</Button>
									) : (
										<span className="text-xs text-muted-foreground">
											Chưa kiểm
										</span>
									),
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
			canEdit,
			isCreator,
			materialNames,
			openEdit,
			removeLineAsync,
			showVerify,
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
						{showVerify &&
							isDraft &&
							" · Lệnh pha chế: mỗi dòng phải được người khác người lập phiếu xác nhận cân trước khi ghi sổ."}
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
					data={issue.lines}
					getRowId={(line) => line.id}
					emptyMessage="Chưa có dòng nào."
				/>
			</CardContent>

			<IssueLineDialog
				key={dialog.key}
				open={dialog.open}
				onOpenChange={(open) => {
					dialog.onOpenChange(open);
					if (!open) clearInitialLot();
				}}
				issue={issue}
				line={dialog.target ?? undefined}
				order={order}
				orderError={orderError}
				initialLot={dialog.target ? undefined : initialLot}
			/>
		</Card>
	);
}
