import { Link } from "@tanstack/react-router";
import { PencilIcon, PlusIcon } from "lucide-react";
import { useMemo } from "react";
import globalServices from "#/api/global";
import type {
	VendorInvoiceDetail,
	VendorInvoiceLine,
} from "#/api/vendor-invoice-api";
import {
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { DeleteAction } from "#/components/common/delete-action";
import { DocTotals } from "#/components/common/doc-totals";
import { SortHint, useLineSort } from "#/components/common/use-line-sort";
import { Badge } from "#/components/ui/badge";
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
	ItemCell,
	LotLink,
	QtyCell,
} from "#/features/stock-docs/components/line-cells";
import { useDialogState } from "#/hooks/use-dialog-state";
import { formatMoney, formatNumber, formatPrice } from "#/lib/format";
import { lineTypeLabels } from "../constants";
import { useVendorInvoiceMutations } from "../hooks";
import { viKeys } from "../queries";
import { ViChargeLineDialog, ViGoodsLineDialog } from "./vi-line-dialogs";

const col = createDataTableColumns<VendorInvoiceLine>();
const right = {
	className: "text-right whitespace-nowrap",
	headerClassName: "text-right",
};

export function ViLinesCard({ invoice }: { invoice: VendorInvoiceDetail }) {
	const canEdit =
		usePermission("VENDOR_INVOICE_UPDATE") && invoice.status === "DRAFT";
	const canViewGr = usePermission("GOODS_RECEIPT_VIEW");
	const goodsDialog = useDialogState<VendorInvoiceLine>();
	const chargeDialog = useDialogState<VendorInvoiceLine>();
	const { removeLine } = useVendorInvoiceMutations(invoice.id);
	const { mutateAsync: removeLineAsync } = removeLine;
	const { canSort, lineNo, rowProps } = useLineSort({
		doc: invoice,
		queryKey: viKeys.detail(invoice.id),
		api: globalServices.vendorInvoice,
		enabled: canEdit,
	});
	const { openEdit: editGoods } = goodsDialog;
	const { openEdit: editCharge } = chargeDialog;
	const currency = invoice.currency;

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
			col.display({
				id: "content",
				header: "Nội dung",
				cell: ({ row: { original: line } }) =>
					line.item ? (
						<div className="space-y-0.5">
							<ItemCell item={line.item} notes={line.notes} />
							{line.gr_line && (
								<div className="font-mono text-xs text-muted-foreground">
									{canViewGr ? (
										<Link
											to="/goods-receipts/$grId"
											params={{ grId: line.gr_line.gr_id }}
											className="hover:underline"
										>
											{line.gr_line.gr_number}
										</Link>
									) : (
										line.gr_line.gr_number
									)}{" "}
									#{line.gr_line.line_no}
									{line.gr_line.po_number && ` · ${line.gr_line.po_number}`}
								</div>
							)}
						</div>
					) : (
						<div className="min-w-0 max-w-72">
							<div
								className="truncate font-medium"
								title={line.description ?? ""}
							>
								{line.description}
							</div>
							<Badge variant="outline" className="mt-0.5">
								{lineTypeLabels[line.line_type]}
							</Badge>
							{line.notes && (
								<div
									className="truncate text-xs text-muted-foreground"
									title={line.notes}
								>
									{line.notes}
								</div>
							)}
						</div>
					),
			}),
			col.display({
				id: "lot",
				header: "Lô",
				cell: ({ row: { original: line } }) =>
					line.gr_line?.lot_id && line.gr_line.lot_code ? (
						<LotLink
							lot={{ id: line.gr_line.lot_id, lot_code: line.gr_line.lot_code }}
						/>
					) : (
						<span className="text-muted-foreground">—</span>
					),
			}),
			col.display({
				id: "qty",
				header: "Số lượng",
				meta: right,
				cell: ({ row: { original: line } }) =>
					line.uom_code ? (
						<QtyCell
							qty={line.qty}
							uomCode={line.uom_code}
							qtyBase={line.qty_base ?? undefined}
							baseUomCode={line.item?.base_uom_code}
						/>
					) : (
						formatNumber(line.qty)
					),
			}),
			col.accessor("unit_price", {
				header: "Đơn giá",
				meta: right,
				cell: ({ row: { original: line } }) => (
					<>
						{formatPrice(line.unit_price, currency)}
						{line.gr_line && (
							<div className="text-xs text-muted-foreground">
								Phiếu nhập {formatPrice(line.gr_line.unit_cost, currency)}
							</div>
						)}
					</>
				),
			}),
			col.accessor("vat_rate_pct", {
				header: "VAT",
				meta: right,
				cell: ({ getValue }) => `${formatNumber(getValue())}%`,
			}),
			col.accessor("line_amount", {
				header: "Thành tiền",
				meta: right,
				cell: ({ row: { original: line } }) => (
					<>
						{money(line.line_amount)}
						<div className="text-xs text-muted-foreground">
							VAT {money(line.line_vat_amount)}
						</div>
					</>
				),
			}),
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
										onClick={() =>
											line.line_type === "GOODS"
												? editGoods(line)
												: editCharge(line)
										}
									>
										<PencilIcon />
									</Button>
									<DeleteAction
										size="sm"
										iconOnly
										label="Xoá dòng"
										title={`Xoá dòng ${line.line_no}?`}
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
		canEdit,
		canViewGr,
		editGoods,
		editCharge,
		removeLineAsync,
		lineNo,
	]);

	const money = (value: string) => formatMoney(value, currency);
	const goodsCount = invoice.lines.filter(
		(l) => l.line_type === "GOODS",
	).length;

	return (
		<Card>
			<CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
				<div className="space-y-1.5">
					<CardTitle>Dòng hoá đơn</CardTitle>
					<CardDescription>
						{goodsCount} dòng hàng · {invoice.lines.length - goodsCount} dòng
						phí · Tiền theo {currency}
						{canSort && <SortHint />}
					</CardDescription>
				</div>
				{canEdit && (
					<div className="flex flex-wrap gap-2">
						<Button variant="outline" onClick={chargeDialog.openCreate}>
							<PlusIcon />
							Dòng phí
						</Button>
						<Button variant="outline" onClick={goodsDialog.openCreate}>
							<PlusIcon />
							Dòng hàng
						</Button>
					</div>
				)}
			</CardHeader>
			<CardContent className="space-y-4">
				<DataTable
					columns={columns}
					data={invoice.lines}
					rowProps={rowProps}
					getRowId={(line) => line.id}
					emptyMessage="Chưa có dòng nào."
				/>
				{invoice.lines.length > 0 && (
					<DocTotals
						rows={[
							{ label: "Cộng tiền (chưa VAT)", value: money(invoice.subtotal) },
							{ label: "Thuế VAT", value: money(invoice.tax_amount) },
							{
								label: "Tổng thanh toán",
								value: money(invoice.total_amount),
								strong: true,
							},
							{
								label: `Quy đổi VND (tỉ giá ${formatNumber(invoice.exchange_rate)})`,
								value: formatMoney(invoice.total_amount_vnd, "VND"),
								hidden: currency === "VND",
							},
						]}
					/>
				)}
			</CardContent>

			<ViGoodsLineDialog
				key={`g-${goodsDialog.key}`}
				open={goodsDialog.open}
				onOpenChange={goodsDialog.onOpenChange}
				invoice={invoice}
				line={goodsDialog.target ?? undefined}
			/>
			<ViChargeLineDialog
				key={`c-${chargeDialog.key}`}
				open={chargeDialog.open}
				onOpenChange={chargeDialog.onOpenChange}
				invoice={invoice}
				line={chargeDialog.target ?? undefined}
			/>
		</Card>
	);
}
