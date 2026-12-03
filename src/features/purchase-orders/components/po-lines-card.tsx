import { PencilIcon, PlusIcon } from "lucide-react";
import type {
	PurchaseOrderDetail,
	PurchaseOrderLine,
} from "#/api/purchase-order-api";
import { DeleteAction } from "#/components/common/delete-action";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import {
	Table,
	TableBody,
	TableCell,
	TableFooter,
	TableHead,
	TableHeader,
	TableRow,
} from "#/components/ui/table";
import { usePermission } from "#/features/auth/permissions";
import { useDialogState } from "#/hooks/use-dialog-state";
import { formatMoney, formatNumber } from "#/lib/format";
import { sameDecimal } from "#/lib/master-data";
import { cn } from "#/lib/utils";
import { usePoMutations } from "../hooks";
import { PoLineDialog } from "./po-line-dialog";

/** Dòng hàng + tổng tiền. Chỉ phiếu nháp thêm / sửa / xoá được dòng */
export function PoLinesCard({ po }: { po: PurchaseOrderDetail }) {
	const canEdit =
		usePermission("PURCHASE_ORDER_UPDATE") && po.status === "DRAFT";
	const showReceived = po.status !== "DRAFT" && po.status !== "CANCELLED";
	const dialog = useDialogState<PurchaseOrderLine>();
	const { removeLine } = usePoMutations(po.id);
	const money = (value: string) => formatMoney(value, po.currency);
	const colCount = 7 + (showReceived ? 1 : 0) + (canEdit ? 1 : 0);

	return (
		<Card>
			<CardHeader className="flex flex-row items-start justify-between gap-4">
				<div className="space-y-1.5">
					<CardTitle>Hàng đặt mua</CardTitle>
					<CardDescription>
						{po.lines.length} dòng · Đơn giá và tiền theo {po.currency}
						{po.status === "DRAFT" &&
							". Xác nhận phiếu sau khi nhập đủ các dòng."}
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
				<div className="overflow-x-auto rounded-2xl border">
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead className="w-10">#</TableHead>
								<TableHead>Hàng hoá</TableHead>
								<TableHead className="text-right">Số lượng</TableHead>
								<TableHead className="text-right">Đơn giá</TableHead>
								<TableHead className="text-right">VAT</TableHead>
								<TableHead className="text-right">Thành tiền</TableHead>
								<TableHead className="text-right">Cộng VAT</TableHead>
								{showReceived && (
									<TableHead className="text-right">Đã nhận</TableHead>
								)}
								{canEdit && <TableHead className="w-20" />}
							</TableRow>
						</TableHeader>
						<TableBody>
							{po.lines.length === 0 ? (
								<TableRow>
									<TableCell
										colSpan={colCount}
										className="h-20 text-center text-muted-foreground"
									>
										Chưa có dòng nào.
									</TableCell>
								</TableRow>
							) : (
								po.lines.map((line) => (
									<TableRow key={line.id}>
										<TableCell className="text-muted-foreground">
											{line.line_no}
										</TableCell>
										<TableCell className="max-w-72">
											<div
												className="truncate font-medium"
												title={line.item.name}
											>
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
										</TableCell>
										<TableCell className="text-right whitespace-nowrap">
											{formatNumber(line.ordered_qty)} {line.uom_code}
											{line.uom_code !== line.item.base_uom_code && (
												<div className="text-xs text-muted-foreground">
													= {formatNumber(line.ordered_qty_base)}{" "}
													{line.item.base_uom_code}
												</div>
											)}
										</TableCell>
										<TableCell className="text-right whitespace-nowrap">
											{money(line.unit_price)}
										</TableCell>
										<TableCell className="text-right">
											{formatNumber(line.vat_rate_pct)}%
										</TableCell>
										<TableCell className="text-right whitespace-nowrap">
											{money(line.line_amount)}
										</TableCell>
										<TableCell className="text-right whitespace-nowrap font-medium">
											{money(line.line_amount_with_vat)}
										</TableCell>
										{showReceived && (
											<TableCell className="text-right whitespace-nowrap">
												<ReceivedQty line={line} />
											</TableCell>
										)}
										{canEdit && (
											<TableCell>
												<div className="flex justify-end">
													<Button
														variant="ghost"
														size="icon-sm"
														aria-label={`Sửa dòng ${line.line_no}`}
														onClick={() => dialog.openEdit(line)}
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
														onDelete={() => removeLine.mutateAsync(line.id)}
													/>
												</div>
											</TableCell>
										)}
									</TableRow>
								))
							)}
						</TableBody>
						{po.lines.length > 0 && (
							<TableFooter>
								<TotalRow
									label="Tiền hàng"
									value={money(po.subtotal)}
									span={colCount}
								/>
								<TotalRow
									label="Thuế VAT"
									value={money(po.tax_amount)}
									span={colCount}
								/>
								{!sameDecimal(po.shipping_fee, "0") && (
									<TotalRow
										label="Phí vận chuyển"
										value={money(po.shipping_fee)}
										span={colCount}
									/>
								)}
								{!sameDecimal(po.discount_amount, "0") && (
									<TotalRow
										label="Chiết khấu"
										value={`−${money(po.discount_amount)}`}
										span={colCount}
									/>
								)}
								<TotalRow
									label="Tổng cộng"
									value={money(po.total_amount)}
									span={colCount}
									strong
								/>
								{po.currency !== "VND" && (
									<TotalRow
										label={`Quy đổi VND (tỉ giá ${formatNumber(po.exchange_rate)})`}
										value={formatMoney(po.total_amount_vnd, "VND")}
										span={colCount}
									/>
								)}
							</TableFooter>
						)}
					</Table>
				</div>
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

function TotalRow({
	label,
	value,
	span,
	strong,
}: {
	label: string;
	value: string;
	span: number;
	strong?: boolean;
}) {
	return (
		<TableRow className={cn(strong && "text-base font-semibold")}>
			<TableCell colSpan={Math.max(span - 2, 1)} className="text-right">
				{label}
			</TableCell>
			<TableCell colSpan={2} className="text-right whitespace-nowrap">
				{value}
			</TableCell>
		</TableRow>
	);
}

/** Đã nhận / đặt (theo đơn vị chính) */
function ReceivedQty({ line }: { line: PurchaseOrderLine }) {
	const received = Number(line.received_qty);
	const ordered = Number(line.ordered_qty_base);
	const done = received >= ordered;
	return (
		<span
			className={cn(
				received === 0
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
