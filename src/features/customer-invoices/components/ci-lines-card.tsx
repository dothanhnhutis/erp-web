import { Link } from "@tanstack/react-router";
import { PencilIcon, PlusIcon } from "lucide-react";
import { useMemo } from "react";
import type {
	CustomerInvoiceDetail,
	CustomerInvoiceLine,
} from "#/api/customer-invoice-api";
import globalServices from "#/api/global";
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
import { ItemCell, QtyCell } from "#/features/stock-docs/components/line-cells";
import { useDialogState } from "#/hooks/use-dialog-state";
import { formatMoney, formatNumber, formatPrice } from "#/lib/format";
import { ciLineTypeLabels } from "../constants";
import { useCustomerInvoiceMutations } from "../hooks";
import { ciKeys } from "../queries";
import { CiGoodsLineDialog, CiOtherLineDialog } from "./ci-line-dialogs";

const col = createDataTableColumns<CustomerInvoiceLine>();
const right = {
	className: "text-right whitespace-nowrap",
	headerClassName: "text-right",
};

function SourceRef({ line }: { line: CustomerInvoiceLine }) {
	const canViewIssue = usePermission("STOCK_ISSUE_VIEW");
	const canViewReturn = usePermission("CUSTOMER_RETURN_VIEW");
	const { issue_line, return_line, sales_order } = line;
	return (
		<div className="font-mono text-xs text-muted-foreground">
			{issue_line &&
				(canViewIssue ? (
					<Link
						to="/stock-issues/$issueId"
						params={{ issueId: issue_line.issue_id }}
						className="hover:underline"
					>
						{issue_line.issue_number}
					</Link>
				) : (
					issue_line.issue_number
				))}
			{issue_line && ` #${issue_line.line_no}`}
			{return_line &&
				(canViewReturn ? (
					<Link
						to="/customer-returns/$returnId"
						params={{ returnId: return_line.return_id }}
						className="hover:underline"
					>
						{return_line.return_number}
					</Link>
				) : (
					return_line.return_number
				))}
			{return_line && ` #${return_line.line_no}`}
			{sales_order && ` · ${sales_order.so_number}`}
			{(issue_line?.lot_code ?? return_line?.lot_code) &&
				` · lô ${issue_line?.lot_code ?? return_line?.lot_code}`}
		</div>
	);
}

export function CiLinesCard({ invoice }: { invoice: CustomerInvoiceDetail }) {
	const canEdit =
		usePermission("CUSTOMER_INVOICE_UPDATE") && invoice.status === "DRAFT";
	const goodsDialog = useDialogState<CustomerInvoiceLine>();
	const otherDialog = useDialogState<CustomerInvoiceLine>();
	const { removeLine } = useCustomerInvoiceMutations(invoice.id);
	const { mutateAsync: removeLineAsync } = removeLine;
	const { canSort, lineNo, rowProps } = useLineSort({
		doc: invoice,
		queryKey: ciKeys.detail(invoice.id),
		api: globalServices.customerInvoice,
		enabled: canEdit,
	});
	const { openEdit: editGoods } = goodsDialog;
	const { openEdit: editOther } = otherDialog;
	const currency = invoice.currency;
	const credit = invoice.kind === "CREDIT_NOTE";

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
							<SourceRef line={line} />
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
								{ciLineTypeLabels[line.line_type]}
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
												: editOther(line)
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
	}, [currency, canEdit, editGoods, editOther, removeLineAsync, lineNo]);

	const money = (value: string) => formatMoney(value, currency);
	const goodsCount = invoice.lines.filter(
		(l) => l.line_type === "GOODS",
	).length;

	return (
		<Card>
			<CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
				<div className="space-y-1.5">
					<CardTitle>
						{credit ? "Dòng điều chỉnh giảm" : "Dòng hoá đơn"}
					</CardTitle>
					<CardDescription>
						{goodsCount} dòng hàng · {invoice.lines.length - goodsCount} dòng{" "}
						{credit ? "giảm giá" : "khác"} · Tiền theo {currency}
						{canSort && <SortHint />}
					</CardDescription>
				</div>
				{canEdit && (
					<div className="flex flex-wrap gap-2">
						<Button variant="outline" onClick={otherDialog.openCreate}>
							<PlusIcon />
							{credit ? "Dòng giảm giá" : "Dòng khác"}
						</Button>
						<Button variant="outline" onClick={goodsDialog.openCreate}>
							<PlusIcon />
							{credit ? "Dòng hàng trả" : "Dòng hàng"}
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
								label: credit ? "Tổng giảm" : "Tổng thanh toán",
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

			<CiGoodsLineDialog
				key={`g-${goodsDialog.key}`}
				open={goodsDialog.open}
				onOpenChange={goodsDialog.onOpenChange}
				invoice={invoice}
				line={goodsDialog.target ?? undefined}
			/>
			<CiOtherLineDialog
				key={`o-${otherDialog.key}`}
				open={otherDialog.open}
				onOpenChange={otherDialog.onOpenChange}
				invoice={invoice}
				line={otherDialog.target ?? undefined}
			/>
		</Card>
	);
}
