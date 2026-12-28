import { ArrowDownIcon, ArrowUpIcon, PencilIcon, PlusIcon } from "lucide-react";
import { useCallback, useMemo } from "react";
import type {
	PurchaseOrderDetail,
	PurchaseOrderLine,
} from "#/api/purchase-order-api";
import {
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { DeleteAction } from "#/components/common/delete-action";
import { DocTotals } from "#/components/common/doc-totals";
import { DragHandle } from "#/components/common/drag-handle";
import { useDragSort } from "#/components/common/drag-sort";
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
import { ItemCell } from "#/features/stock-docs/components/line-cells";
import { useDialogState } from "#/hooks/use-dialog-state";
import { dec } from "#/lib/decimal";
import { getErrorMessage } from "#/lib/form-errors";
import { formatMoney, formatNumber, formatPrice } from "#/lib/format";
import { sameDecimal } from "#/lib/master-data";
import { cn } from "#/lib/utils";
import { usePoMutations } from "../hooks";
import { moveId } from "../reorder";
import { PoLineDialog } from "./po-line-dialog";

const col = createDataTableColumns<PurchaseOrderLine>();
const right = {
	className: "text-right whitespace-nowrap",
	headerClassName: "text-right",
};

export function PoLinesCard({ po }: { po: PurchaseOrderDetail }) {
	const canEdit =
		usePermission("PURCHASE_ORDER_UPDATE") && po.status === "DRAFT";
	const showReceived = po.status !== "DRAFT" && po.status !== "CANCELLED";
	const dialog = useDialogState<PurchaseOrderLine>();
	const { removeLine, reorder } = usePoMutations(po.id);
	const { openEdit } = dialog;
	const { mutateAsync: removeLineAsync } = removeLine;
	const currency = po.currency;
	const { lines } = po;
	const canSort = canEdit && lines.length > 1;
	const { mutate: reorderAll, isPending: sorting } = reorder;
	const move = useCallback(
		(from: number, to: number) => {
			if (sorting) return;
			reorderAll(
				moveId(
					lines.map((line) => line.id),
					from,
					to,
				),
				{
					onError: (error) =>
						toast.add({
							type: "error",
							title: getErrorMessage(error, "Không lưu được thứ tự dòng"),
						}),
				},
			);
		},
		[lines, reorderAll, sorting],
	);
	const sort = useDragSort(move);
	const { handleProps } = sort;

	const columns = useMemo(() => {
		const money = (value: string) => formatMoney(value, currency);
		return col.columns([
			col.accessor("line_no", {
				header: "#",
				meta: {
					className: "w-10 text-muted-foreground",
					headerClassName: "w-10",
				},
				cell: ({ row: { index }, getValue }) =>
					canSort ? (
						<div className="flex items-center gap-1 tabular-nums">
							<DragHandle
								{...handleProps(index)}
								label={`Kéo dòng ${getValue()}`}
								className="pointer-coarse:hidden"
							/>
							<div className="hidden flex-col pointer-coarse:flex">
								<Button
									variant="ghost"
									size="icon-sm"
									aria-label={`Đưa dòng ${getValue()} lên`}
									disabled={index === 0}
									onClick={() => move(index, index - 1)}
								>
									<ArrowUpIcon />
								</Button>
								<Button
									variant="ghost"
									size="icon-sm"
									aria-label={`Đưa dòng ${getValue()} xuống`}
									disabled={index === lines.length - 1}
									onClick={() => move(index, index + 1)}
								>
									<ArrowDownIcon />
								</Button>
							</div>
							{getValue()}
						</div>
					) : (
						getValue()
					),
			}),
			col.display({
				id: "item",
				header: "Hàng hoá",
				meta: { className: "max-w-72" },
				cell: ({ row: { original: line } }) => (
					<ItemCell item={line.item} notes={line.notes} vendorItem={line} />
				),
			}),
			col.display({
				id: "qty",
				header: "Số lượng",
				meta: right,
				cell: ({ row: { original: line } }) => (
					<>
						{formatNumber(line.ordered_qty)} {line.uom_code}
						{line.uom_code !== line.item.base_uom_code && (
							<div className="text-xs text-muted-foreground">
								= {formatNumber(line.ordered_qty_base)}{" "}
								{line.item.base_uom_code}
							</div>
						)}
					</>
				),
			}),
			col.accessor("unit_price", {
				header: "Đơn giá",
				meta: right,
				cell: ({ getValue }) => formatPrice(getValue(), currency),
			}),
			col.accessor("vat_rate_pct", {
				header: "VAT",
				meta: right,
				cell: ({ getValue }) => `${formatNumber(getValue())}%`,
			}),
			col.accessor("line_amount", {
				header: "Thành tiền",
				meta: right,
				cell: ({ getValue }) => money(getValue()),
			}),
			col.accessor("line_amount_with_vat", {
				header: "Cộng VAT",
				meta: { ...right, className: `${right.className} font-medium` },
				cell: ({ getValue }) => money(getValue()),
			}),
			...(showReceived
				? [
						col.display({
							id: "received",
							header: "Đã nhận",
							meta: right,
							cell: ({ row: { original: line } }) => (
								<ReceivedQty line={line} />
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
		]);
	}, [
		currency,
		showReceived,
		canEdit,
		canSort,
		lines.length,
		move,
		handleProps,
		openEdit,
		removeLineAsync,
	]);

	const money = (value: string) => formatMoney(value, po.currency);

	return (
		<Card>
			<CardHeader className="flex flex-row items-start justify-between gap-4">
				<div className="space-y-1.5">
					<CardTitle>Hàng đặt mua</CardTitle>
					<CardDescription>
						{po.lines.length} dòng · Đơn giá và tiền theo {po.currency}
						{po.status === "DRAFT" &&
							". Xác nhận phiếu sau khi nhập đủ các dòng."}
						{canSort && (
							<span className="pointer-coarse:hidden">
								{" "}
								Kéo tay nắm ở đầu dòng để đổi thứ tự.
							</span>
						)}
					</CardDescription>
				</div>
				{canEdit && (
					<Button variant="outline" onClick={dialog.openCreate}>
						<PlusIcon />
						Thêm dòng
					</Button>
				)}
			</CardHeader>
			<CardContent className="space-y-4">
				<DataTable
					columns={columns}
					data={lines}
					rowProps={
						canSort
							? (index) => {
									const { dragging, target, above } = sort.state(index);
									return {
										...sort.itemProps(index),
										className: cn(
											dragging && "opacity-40",
											target &&
												(above
													? "border-t-2 border-t-primary"
													: "border-b-2 border-b-primary"),
										),
									};
								}
							: undefined
					}
					getRowId={(line) => line.id}
					emptyMessage="Chưa có dòng nào."
				/>
				{po.lines.length > 0 && (
					<DocTotals
						rows={[
							{ label: "Tiền hàng", value: money(po.subtotal) },
							{ label: "Thuế VAT", value: money(po.tax_amount) },
							{
								label: "Phí vận chuyển",
								value: money(po.shipping_fee),
								hidden: sameDecimal(po.shipping_fee, "0"),
							},
							{
								label: "Chiết khấu",
								value: `−${money(po.discount_amount)}`,
								hidden: sameDecimal(po.discount_amount, "0"),
							},
							{
								label: "Tổng cộng",
								value: money(po.total_amount),
								strong: true,
							},
							{
								label: `Quy đổi VND (tỉ giá ${formatNumber(po.exchange_rate)})`,
								value: formatMoney(po.total_amount_vnd, "VND"),
								hidden: po.currency === "VND",
							},
						]}
					/>
				)}
			</CardContent>

			<PoLineDialog
				key={dialog.key}
				open={dialog.open}
				onOpenChange={dialog.onOpenChange}
				po={po}
				line={dialog.target ?? undefined}
			/>
		</Card>
	);
}

function ReceivedQty({ line }: { line: PurchaseOrderLine }) {
	const received = line.received_qty;
	const done = dec.gte(received, line.ordered_qty_base);
	return (
		<span
			className={cn(
				dec.isZero(received)
					? "text-muted-foreground"
					: done
						? "text-emerald-700 dark:text-emerald-400"
						: "text-amber-700 dark:text-amber-400",
			)}
		>
			{formatNumber(line.received_qty)} / {formatNumber(line.ordered_qty_base)}{" "}
			{line.item.base_uom_code}
		</span>
	);
}
