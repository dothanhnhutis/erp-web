import { PencilIcon, PlusIcon } from "lucide-react";
import { useMemo } from "react";
import globalServices from "#/api/global";
import type {
	SalesOrderDetail,
	SalesOrderLine,
	SoAvailability,
} from "#/api/sales-order-api";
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
import { useDialogState } from "#/hooks/use-dialog-state";
import { dec } from "#/lib/decimal";
import { formatMoney, formatNumber, formatPrice } from "#/lib/format";
import { sameDecimal } from "#/lib/master-data";
import { cn } from "#/lib/utils";
import { isOpenSo } from "../constants";
import { useSoMutations } from "../hooks";
import { soKeys } from "../queries";
import { SoLineDialog } from "./so-line-dialog";

const col = createDataTableColumns<SalesOrderLine>();
const right = {
	className: "text-right whitespace-nowrap",
	headerClassName: "text-right",
};

export function SoLinesCard({
	so,
	availability,
}: {
	so: SalesOrderDetail;
	availability: SoAvailability[] | undefined;
}) {
	const canEdit = usePermission("SALES_ORDER_UPDATE") && so.status === "DRAFT";
	const showDelivered = so.status !== "DRAFT" && so.status !== "CANCELLED";
	const showAvailable = so.status === "DRAFT" || isOpenSo(so.status);
	const availableByLine = useMemo(
		() => new Map((availability ?? []).map((a) => [a.line_id, a])),
		[availability],
	);
	const dialog = useDialogState<SalesOrderLine>();
	const { removeLine } = useSoMutations(so.id);
	const { openEdit } = dialog;
	const { mutateAsync: removeLineAsync } = removeLine;
	const { canSort, lineNo, rowProps } = useLineSort({
		doc: so,
		queryKey: soKeys.detail(so.id),
		api: globalServices.salesOrder,
		enabled: canEdit,
	});
	const currency = so.currency;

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
				id: "item",
				header: "Hàng hoá",
				meta: { className: "max-w-72" },
				cell: ({ row: { original: line } }) => (
					<>
						<div className="truncate font-medium" title={line.item.name}>
							{line.item.name}
						</div>
						<div className="font-mono text-xs text-muted-foreground">
							{line.item.code}
						</div>
						{line.notes && (
							<div
								className="truncate text-xs text-muted-foreground"
								title={line.notes}
							>
								{line.notes}
							</div>
						)}
					</>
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
			...(showDelivered
				? [
						col.display({
							id: "delivered",
							header: "Đã giao",
							meta: right,
							cell: ({ row: { original: line } }) => (
								<DeliveredQty line={line} />
							),
						}),
					]
				: []),
			...(showAvailable
				? [
						col.display({
							id: "available",
							header: "Có sẵn",
							meta: right,
							cell: ({ row: { original: line } }) => (
								<AvailableQty
									line={line}
									availability={availableByLine.get(line.id)}
								/>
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
		showDelivered,
		showAvailable,
		availableByLine,
		canEdit,
		openEdit,
		removeLineAsync,
		lineNo,
	]);

	const money = (value: string) => formatMoney(value, so.currency);

	return (
		<Card>
			<CardHeader className="flex flex-row items-start justify-between gap-4">
				<div className="space-y-1.5">
					<CardTitle>Hàng bán</CardTitle>
					<CardDescription>
						{so.lines.length} dòng · Đơn giá và tiền theo {so.currency}
						{so.status === "DRAFT" &&
							". Xác nhận đơn sau khi nhập đủ các dòng."}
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
			<CardContent className="space-y-4">
				<DataTable
					columns={columns}
					data={so.lines}
					rowProps={rowProps}
					getRowId={(line) => line.id}
					emptyMessage="Chưa có dòng nào."
				/>
				{so.lines.length > 0 && (
					<DocTotals
						rows={[
							{ label: "Tiền hàng", value: money(so.subtotal) },
							{ label: "Thuế VAT", value: money(so.tax_amount) },
							{
								label: "Phí vận chuyển",
								value: money(so.shipping_fee),
								hidden: sameDecimal(so.shipping_fee, "0"),
							},
							{
								label: "Chiết khấu",
								value: `−${money(so.discount_amount)}`,
								hidden: sameDecimal(so.discount_amount, "0"),
							},
							{
								label: "Tổng cộng",
								value: money(so.total_amount),
								strong: true,
							},
							{
								label: `Quy đổi VND (tỉ giá ${formatNumber(so.exchange_rate)})`,
								value: formatMoney(so.total_amount_vnd, "VND"),
								hidden: so.currency === "VND",
							},
						]}
					/>
				)}
			</CardContent>

			<SoLineDialog
				key={dialog.key}
				open={dialog.open}
				onOpenChange={dialog.onOpenChange}
				so={so}
				line={dialog.target ?? undefined}
			/>
		</Card>
	);
}

function DeliveredQty({ line }: { line: SalesOrderLine }) {
	const done = dec.isZero(line.remaining_qty_base);
	const uom = line.item.base_uom_code;
	return (
		<>
			<span
				className={cn(
					dec.isZero(line.delivered_qty_base)
						? "text-muted-foreground"
						: done
							? "text-emerald-700 dark:text-emerald-400"
							: "text-amber-700 dark:text-amber-400",
				)}
			>
				{formatNumber(line.delivered_qty_base)} /{" "}
				{formatNumber(line.ordered_qty_base)} {uom}
			</span>
			{!done && (
				<div className="text-xs text-muted-foreground">
					Còn {formatNumber(line.remaining_qty_base)} {uom}
				</div>
			)}
			{!dec.isZero(line.returned_qty_base) && (
				<div className="text-xs text-muted-foreground">
					Khách trả {formatNumber(line.returned_qty_base)} {uom}
				</div>
			)}
		</>
	);
}

function AvailableQty({
	line,
	availability,
}: {
	line: SalesOrderLine;
	availability: SoAvailability | undefined;
}) {
	if (!availability) return <span className="text-muted-foreground">—</span>;
	const uom = line.item.base_uom_code;
	const short = dec.sign(availability.short_qty_base) > 0;
	return (
		<>
			{formatNumber(availability.available_qty_base)} {uom}
			{short && (
				<div className="text-xs text-amber-700 dark:text-amber-400">
					Thiếu {formatNumber(availability.short_qty_base)} {uom}
				</div>
			)}
		</>
	);
}
