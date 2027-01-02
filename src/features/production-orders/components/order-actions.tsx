import { Link, useNavigate } from "@tanstack/react-router";
import { BanIcon, CheckCheckIcon, PrinterIcon, SendIcon } from "lucide-react";
import { useState } from "react";
import type {
	MaterialShortage,
	ProductionOrderDetail,
} from "#/api/production-order-api";
import { ConfirmDialog } from "#/components/common/confirm-dialog";
import { DeleteAction } from "#/components/common/delete-action";
import { Button, buttonVariants } from "#/components/ui/button";
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "#/components/ui/dialog";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "#/components/ui/table";
import { usePermission } from "#/features/auth/permissions";
import { ItemCell } from "#/features/stock-docs/components/line-cells";
import { useRunStockAction } from "#/features/stock-docs/use-run-stock-action";
import { AbortDialog } from "#/features/weighing/components/abort-dialog";
import { dec } from "#/lib/decimal";
import { formatNumber } from "#/lib/format";
import { useOrderMutations } from "../hooks";
import { needToReserve } from "./reserve-dialog";

type ConfirmKind = "release" | "cancel" | "abort" | null;

export function OrderActions({
	order,
	onComplete,
	onReserve,
}: {
	order: ProductionOrderDetail;
	onComplete: () => void;
	onReserve: () => void;
}) {
	const navigate = useNavigate();
	const canRelease = usePermission("PRODUCTION_ORDER_RELEASE");
	const canComplete = usePermission("PRODUCTION_ORDER_COMPLETE");
	const canDelete = usePermission("PRODUCTION_ORDER_DELETE");
	const { release, cancel, remove } = useOrderMutations(order.id);
	const run = useRunStockAction();
	const [confirm, setConfirm] = useState<ConfirmKind>(null);
	const [result, setResult] = useState<MaterialShortage[] | null>(null);
	const active = order.status === "RELEASED" || order.status === "IN_PROGRESS";
	const compounding = order.production_type === "COMPOUNDING";
	const started =
		compounding && order.issues.some((i) => i.status !== "CANCELLED");

	return (
		<>
			{active && compounding && (
				<Link
					to="/production-orders/$orderId/weigh-sheet"
					params={{ orderId: order.id }}
					className={buttonVariants({ variant: "outline" })}
				>
					<PrinterIcon />
					In phiếu cân
				</Link>
			)}
			{order.status === "DRAFT" && canDelete && (
				<DeleteAction
					variant="outline"
					label="Xoá lệnh"
					title={`Xoá lệnh nháp ${order.order_number}?`}
					successMessage="Đã xoá lệnh"
					onDelete={() => remove.mutateAsync()}
					onDeleted={() =>
						navigate({ to: "/production-orders", replace: true })
					}
				/>
			)}
			{active && canRelease && (
				<Button
					variant="outline"
					onClick={() => setConfirm(started ? "abort" : "cancel")}
				>
					<BanIcon />
					{started ? "Huỷ mẻ đang cân" : "Huỷ lệnh"}
				</Button>
			)}
			{order.status === "DRAFT" && canRelease && (
				<Button onClick={() => setConfirm("release")}>
					<SendIcon />
					Phát lệnh
				</Button>
			)}
			{order.status === "IN_PROGRESS" && canComplete && (
				<Button onClick={onComplete}>
					<CheckCheckIcon />
					Hoàn thành
				</Button>
			)}

			<ConfirmDialog
				open={confirm === "release"}
				onOpenChange={(open) => setConfirm(open ? "release" : null)}
				title={`Phát lệnh ${order.order_number}?`}
				description={`Chụp định mức từ công thức v${order.bom_version} cho ${formatNumber(order.planned_qty)} ${order.uom_code}, giữ hàng không theo lô theo FEFO. Hàng theo lô chọn lô để giữ sau khi phát. Lệnh không sửa được nữa.`}
				confirmLabel="Phát lệnh"
				onConfirm={() =>
					run(async () => {
						const { data } = await release.mutateAsync([]);
						setResult(data.shortages);
					}, "Đã phát lệnh")
				}
			/>
			<ConfirmDialog
				open={confirm === "cancel"}
				onOpenChange={(open) => setConfirm(open ? "cancel" : null)}
				title={`Huỷ lệnh ${order.order_number}?`}
				description="Nhả mọi phần hàng đang giữ. Nguyên vật liệu đã xuất phải được trả về kho (hoặc huỷ phiếu xuất) trước khi huỷ lệnh."
				confirmLabel="Huỷ lệnh"
				cancelLabel="Không huỷ"
				destructive
				reason="required"
				reasonLabel="Lý do huỷ"
				reasonMaxLength={500}
				onConfirm={(reason) =>
					run(() => cancel.mutateAsync(reason), "Đã huỷ lệnh")
				}
			/>
			{active && canRelease && (
				<AbortDialog
					open={confirm === "abort"}
					onOpenChange={(open) => setConfirm(open ? "abort" : null)}
					order={order}
				/>
			)}
			<ReleaseResultDialog
				shortages={result}
				onClose={() => setResult(null)}
				onReserve={() => {
					setResult(null);
					onReserve();
				}}
			/>
		</>
	);
}

function ReleaseResultDialog({
	shortages,
	onClose,
	onReserve,
}: {
	shortages: MaterialShortage[] | null;
	onClose: () => void;
	onReserve: () => void;
}) {
	const rows = (shortages ?? []).filter(
		(s) => Number(s.short_qty_base) > 0 || dec.sign(needToReserve(s)) > 0,
	);
	const lotPending = rows.some(
		(s) => s.is_lot_managed && dec.sign(needToReserve(s)) > 0,
	);
	return (
		<Dialog
			open={!!shortages && rows.length > 0}
			onOpenChange={(open) => !open && onClose()}
		>
			<DialogContent className="sm:max-w-3xl">
				<DialogHeader>
					<DialogTitle>Đã phát lệnh — còn hàng chưa giữ đủ</DialogTitle>
					<DialogDescription>
						{lotPending
							? "Hàng theo lô cần chọn lô để giữ. Hàng thiếu thật cần nhập thêm (hoặc chờ QC) trước khi xuất."
							: "Các hàng dưới đây chưa đủ tồn dùng được để giữ."}
					</DialogDescription>
				</DialogHeader>
				<div className="max-h-[60dvh] overflow-y-auto rounded-2xl border">
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>Hàng</TableHead>
								<TableHead className="text-right">Còn cần giữ</TableHead>
								<TableHead className="text-right">Còn dùng được</TableHead>
								<TableHead className="text-right">Thiếu thật</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{rows.map((s) => (
								<TableRow key={s.item.id}>
									<TableCell>
										<ItemCell item={s.item} />
										{s.is_lot_managed && (
											<span className="text-xs text-muted-foreground">
												Theo lô
											</span>
										)}
									</TableCell>
									<TableCell className="text-right tabular-nums">
										{formatNumber(needToReserve(s))}
									</TableCell>
									<TableCell className="text-right tabular-nums">
										{formatNumber(s.available_qty_base)}
									</TableCell>
									<TableCell className="text-right tabular-nums text-destructive">
										{Number(s.short_qty_base) > 0
											? `${formatNumber(s.short_qty_base)} ${s.item.base_uom_code}`
											: ""}
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>
				</div>
				<DialogFooter>
					<DialogClose render={<Button variant="outline" />}>Đóng</DialogClose>
					{lotPending && <Button onClick={onReserve}>Chọn lô để giữ</Button>}
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
