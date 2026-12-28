import { PencilIcon, PlusIcon } from "lucide-react";
import { useMemo } from "react";
import type {
	CustomerReturnDetail,
	CustomerReturnLine,
} from "#/api/customer-return-api";
import globalServices from "#/api/global";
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
	LotCell,
	QtyCell,
} from "#/features/stock-docs/components/line-cells";
import { useDialogState } from "#/hooks/use-dialog-state";
import { formatDateTime, userName } from "#/lib/format";
import { returnDecisionMap } from "../constants";
import { useReturnMutations } from "../hooks";
import { returnKeys } from "../queries";
import { ReturnLineDialog } from "./return-line-dialog";

const col = createDataTableColumns<CustomerReturnLine>();

export function ReturnLinesCard({ ret }: { ret: CustomerReturnDetail }) {
	const canEdit =
		usePermission("CUSTOMER_RETURN_UPDATE") && ret.status === "DRAFT";
	const showDecision = ret.status === "POSTED";
	const dialog = useDialogState<CustomerReturnLine>();
	const { openEdit } = dialog;
	const { removeLine } = useReturnMutations(ret.id);
	const { mutateAsync: removeLineAsync } = removeLine;
	const { canSort, lineNo, rowProps } = useLineSort({
		doc: ret,
		queryKey: returnKeys.detail(ret.id),
		api: globalServices.customerReturn,
		enabled: canEdit,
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
					header: "Vị trí hàng trả",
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
				...(showDecision
					? [
							col.display({
								id: "decision",
								header: "QC",
								cell: ({ row: { original: line } }) => (
									<DecisionCell line={line} />
								),
							}),
						]
					: []),
				...(canEdit
					? [
							col.display({
								id: "actions",
								header: "",
								meta: { className: "w-20", headerClassName: "w-20" },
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
		[canEdit, showDecision, openEdit, removeLineAsync, lineNo],
	);

	return (
		<Card>
			<CardHeader className="flex flex-row items-start justify-between gap-4">
				<div className="space-y-1.5">
					<CardTitle>Hàng khách trả</CardTitle>
					<CardDescription>
						{ret.lines.length} dòng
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
					data={ret.lines}
					rowProps={rowProps}
					getRowId={(line) => line.id}
					emptyMessage="Chưa có dòng nào."
				/>
			</CardContent>
			{canEdit && (
				<ReturnLineDialog
					key={dialog.key}
					open={dialog.open}
					onOpenChange={dialog.onOpenChange}
					ret={ret}
					line={dialog.target ?? undefined}
				/>
			)}
		</Card>
	);
}

function DecisionCell({ line }: { line: CustomerReturnLine }) {
	if (!line.decision) return <span className="text-muted-foreground">—</span>;
	return (
		<div className="max-w-56 space-y-1 text-xs">
			<StatusBadge status={line.decision} map={returnDecisionMap} />
			{line.decided_by && (
				<div className="text-muted-foreground">
					{userName(line.decided_by)} · {formatDateTime(line.decided_at)}
				</div>
			)}
			{line.decision_notes && (
				<div className="break-words">{line.decision_notes}</div>
			)}
		</div>
	);
}
