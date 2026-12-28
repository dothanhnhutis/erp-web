import { PencilIcon, PlusIcon } from "lucide-react";
import { useMemo } from "react";
import globalServices from "#/api/global";
import type {
	GoodsReceiptDetail,
	GoodsReceiptLine,
} from "#/api/goods-receipt-api";
import {
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { DeleteAction } from "#/components/common/delete-action";
import { DocTotals } from "#/components/common/doc-totals";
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
import { useOperationMode } from "#/features/operation-mode/queries";
import {
	BinCell,
	ItemCell,
	LotLink,
	QtyCell,
	VendorLotCell,
} from "#/features/stock-docs/components/line-cells";
import { useDialogState } from "#/hooks/use-dialog-state";
import { dec } from "#/lib/decimal";
import { formatMoney, formatNumber, formatPrice } from "#/lib/format";
import { sameDecimal } from "#/lib/master-data";
import { receiptCheckLabels } from "../constants";
import { useGrMutations } from "../hooks";
import { grKeys } from "../queries";
import { GrLineDialog } from "./gr-line-dialog";

const col = createDataTableColumns<GoodsReceiptLine>();
const right = {
	className: "text-right whitespace-nowrap",
	headerClassName: "text-right",
};

export function GrLinesCard({
	gr,
	actions,
}: {
	gr: GoodsReceiptDetail;
	actions?: React.ReactNode;
}) {
	const canEdit =
		usePermission("GOODS_RECEIPT_UPDATE") && gr.status === "DRAFT";
	const posted = gr.status !== "DRAFT";
	const dialog = useDialogState<GoodsReceiptLine>();
	const { openEdit } = dialog;
	const { removeLine } = useGrMutations(gr.id);
	const { mutateAsync: removeLineAsync } = removeLine;
	const { canSort, lineNo, rowProps } = useLineSort({
		doc: gr,
		queryKey: grKeys.detail(gr.id),
		api: globalServices.goodsReceipt,
		enabled: canEdit,
	});
	const currency = gr.currency;
	const byPo = gr.source_type === "PURCHASE_ORDER";
	const { isBasic } = useOperationMode();

	const columns = useMemo(() => {
		const money = (value: string) => formatMoney(value, currency);
		return col.columns([
			col.accessor("line_no", {
				header: "#",
				meta: {
					className: "w-10 text-muted-foreground",
					headerClassName: "w-10",
				},
				cell: ({ row, getValue }) => lineNo(row.index, getValue()),
			}),
			...(byPo
				? [
						col.display({
							id: "po_line",
							header: "Dòng PO",
							meta: { className: "whitespace-nowrap" },
							cell: ({ row: { original: line } }) =>
								line.po_line ? (
									<div>
										<div className="font-mono text-xs">
											{line.po_line.po_number} · {line.po_line.line_no}
										</div>
										<div className="text-xs text-muted-foreground">
											Đã nhận {formatNumber(line.po_line.received_qty_base)} /{" "}
											{formatNumber(line.po_line.ordered_qty_base)}{" "}
											{line.item.base_uom_code}
										</div>
									</div>
								) : (
									"—"
								),
						}),
					]
				: []),
			col.display({
				id: "item",
				header: "Hàng hoá",
				cell: ({ row: { original: line } }) => (
					<ItemCell item={line.item} notes={line.notes} vendorItem={line} />
				),
			}),
			col.display({
				id: "invoice_qty",
				header: "SL hoá đơn",
				meta: right,
				cell: ({ row: { original: line } }) => (
					<QtyCell
						qty={line.invoice_qty}
						uomCode={line.uom_code}
						qtyBase={line.invoice_qty_base}
						baseUomCode={line.item.base_uom_code}
					/>
				),
			}),
			col.display({
				id: "qty",
				header: "Thực nhận",
				meta: right,
				cell: ({ row: { original: line } }) => (
					<QtyCell
						qty={line.received_qty}
						uomCode={line.uom_code}
						qtyBase={line.received_qty_base}
						baseUomCode={line.item.base_uom_code}
					/>
				),
			}),
			col.display({
				id: "diff_qty",
				header: "Chênh lệch",
				meta: right,
				cell: ({ row: { original: line } }) => <DiffCell line={line} />,
			}),
			col.display({
				id: "bin",
				header: "Vị trí",
				cell: ({ row: { original: line } }) => <BinCell bin={line.bin} />,
			}),
			col.display({
				id: "vendor_lot",
				header: "Lô NCC",
				cell: ({ row: { original: line } }) => (
					<VendorLotCell vendorLot={line.vendor_lot} />
				),
			}),
			col.display({
				id: "check",
				header: "Đối chiếu",
				cell: ({ row: { original: line } }) => (
					<CheckCell line={line} pending={isBasic && !posted} />
				),
			}),
			col.accessor("delivery_note_no", {
				header: "Phiếu giao hàng",
				meta: { className: "whitespace-nowrap font-mono text-xs" },
				cell: ({ getValue }) =>
					getValue() ?? <span className="text-muted-foreground">—</span>,
			}),
			col.accessor("unit_cost", {
				header: "Đơn giá",
				meta: right,
				cell: ({ row: { original: line } }) => (
					<>
						<div>{formatPrice(line.unit_cost, currency)}</div>
						{line.po_line &&
							dec.cmp(line.unit_cost, line.po_line.unit_price) !== 0 && (
								<div className="text-xs text-amber-700 dark:text-amber-400">
									Đơn mua {formatPrice(line.po_line.unit_price, currency)}
								</div>
							)}
					</>
				),
			}),
			col.accessor("line_amount", {
				header: "Thành tiền",
				meta: right,
				cell: ({ row: { original: line } }) => (
					<>
						<div>{money(line.line_amount)}</div>
						{currency !== "VND" && (
							<div className="text-xs text-muted-foreground">
								{formatMoney(line.line_amount_vnd, "VND")} · tỉ giá{" "}
								{formatNumber(line.exchange_rate)}
							</div>
						)}
					</>
				),
			}),
			...(posted
				? [
						col.accessor("allocated_cost", {
							header: "CP phân bổ",
							meta: right,
							cell: ({ getValue }) => money(getValue()),
						}),
					]
				: []),
			col.accessor("package_count", {
				header: "Thùng",
				meta: right,
				cell: ({ getValue }) => getValue() ?? "—",
			}),
			...(posted
				? [
						col.display({
							id: "lot",
							header: "Lô",
							cell: ({ row: { original: line } }) =>
								line.lot ? (
									<LotLink lot={line.lot} status={line.lot.status} />
								) : (
									"—"
								),
						}),
					]
				: isBasic
					? []
					: [
							col.display({
								id: "qc",
								header: "QC",
								cell: ({ row: { original: line } }) =>
									line.requires_qc ? (
										<span className="text-xs text-amber-700 dark:text-amber-400">
											Cần QC
										</span>
									) : (
										<span className="text-xs text-muted-foreground">Không</span>
									),
							}),
						]),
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
		byPo,
		posted,
		isBasic,
		canEdit,
		openEdit,
		removeLineAsync,
		lineNo,
	]);

	const money = (value: string) => formatMoney(value, gr.currency);
	const rates = new Set(gr.lines.map((l) => dec.str(l.exchange_rate)));
	const vndLabel =
		rates.size > 1
			? "Tổng quy đổi VND (theo tỉ giá từng phiếu mua)"
			: `Tổng quy đổi VND (tỉ giá ${formatNumber(gr.lines[0]?.exchange_rate ?? gr.exchange_rate)})`;

	return (
		<Card>
			<CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
				<div className="space-y-1.5">
					<CardTitle>Hàng nhận</CardTitle>
					<CardDescription>
						{gr.lines.length} dòng · Đơn giá và tiền theo {gr.currency}
						{gr.status === "DRAFT" &&
							(isBasic
								? ". Bấm sửa từng dòng để ghi lô NCC và cách đối chiếu, rồi ghi sổ."
								: ". Ghi sổ sau khi kiểm đủ số lượng, vị trí và lô NCC.")}
						{canSort && <SortHint />}
					</CardDescription>
				</div>
				<div className="flex flex-wrap gap-2">
					{actions}
					{canEdit && (
						<Button variant="outline" onClick={dialog.openCreate}>
							<PlusIcon />
							Thêm dòng
						</Button>
					)}
				</div>
			</CardHeader>
			<CardContent className="space-y-4">
				<DataTable
					columns={columns}
					data={gr.lines}
					rowProps={rowProps}
					getRowId={(line) => line.id}
					emptyMessage="Chưa có dòng nào."
				/>
				{gr.lines.length > 0 && (
					<DocTotals
						rows={[
							{ label: "Tiền hàng", value: money(gr.goods_amount) },
							{
								label: gr.extra_cost_notes
									? `Chi phí mua thêm (${gr.extra_cost_notes})`
									: "Chi phí mua thêm",
								value: money(gr.extra_cost),
								hidden: sameDecimal(gr.extra_cost, "0"),
							},
							{
								label: gr.currency === "VND" ? "Tổng cộng" : vndLabel,
								value: formatMoney(gr.total_amount_vnd, "VND"),
								strong: true,
							},
						]}
					/>
				)}
			</CardContent>

			<GrLineDialog
				key={dialog.key}
				open={dialog.open}
				onOpenChange={dialog.onOpenChange}
				gr={gr}
				line={dialog.target ?? undefined}
			/>
		</Card>
	);
}

function CheckCell({
	line,
	pending,
}: {
	line: GoodsReceiptLine;
	pending: boolean;
}) {
	const { method, matched, notes } = line.check;
	if (!method)
		return (
			<span
				className={
					pending
						? "text-xs text-amber-700 dark:text-amber-400"
						: "text-xs text-muted-foreground"
				}
			>
				{pending ? "Chưa đối chiếu" : "—"}
			</span>
		);
	return (
		<div className="max-w-48 text-xs">
			<div className="whitespace-nowrap">{receiptCheckLabels[method]}</div>
			<div
				className={
					matched
						? "text-emerald-700 dark:text-emerald-400"
						: "text-destructive"
				}
			>
				{matched ? "Khớp" : "Không khớp"}
			</div>
			{notes && (
				<div className="truncate text-muted-foreground" title={notes}>
					{notes}
				</div>
			)}
		</div>
	);
}

function DiffCell({ line }: { line: GoodsReceiptLine }) {
	const sign = dec.sign(line.diff_qty);
	if (sign === 0) return <span className="text-muted-foreground">—</span>;
	return (
		<span
			className={
				sign > 0
					? "text-emerald-700 tabular-nums dark:text-emerald-400"
					: "text-destructive tabular-nums"
			}
		>
			{sign > 0 ? "+" : "−"}
			{formatNumber(dec.abs(line.diff_qty))} {line.uom_code}
		</span>
	);
}
