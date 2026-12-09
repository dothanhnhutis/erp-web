import { Link } from "@tanstack/react-router";
import { PlusIcon, Undo2Icon } from "lucide-react";
import { useState } from "react";
import type {
	OrderIssue,
	ProductionOrderDetail,
	ProductionReturn,
	Reservation,
} from "#/api/production-order-api";
import { ConfirmDialog } from "#/components/common/confirm-dialog";
import {
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { InfoItem } from "#/components/common/info-item";
import { StatusBadge } from "#/components/common/status-badge";
import { Button, buttonVariants } from "#/components/ui/button";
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
	TableHead,
	TableHeader,
	TableRow,
} from "#/components/ui/table";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import { PrintLotPackagesButton } from "#/features/labels/components/print-buttons";
import {
	BinCell,
	ItemCell,
	LotCell,
} from "#/features/stock-docs/components/line-cells";
import { stockDocStatusMap } from "#/features/stock-docs/constants";
import { numberCell } from "#/features/stock-reports/components/stock-card-table";
import { getErrorMessage } from "#/lib/form-errors";
import {
	formatDate,
	formatDateTime,
	formatNumber,
	formatUnitCost,
} from "#/lib/format";
import { formatPartialDate } from "#/lib/partial-date";
import { reservationStatusMap } from "../constants";
import { useOrderMutations } from "../hooks";

const isActive = (o: ProductionOrderDetail) =>
	o.status === "RELEASED" || o.status === "IN_PROGRESS";

// ---------------------------------------------------------------- Giữ hàng

const resCol = createDataTableColumns<Reservation>();

/** Phần hàng đang / đã giữ cho lệnh; nhả từng dòng đang giữ */
export function ReservationsTab({
	order,
	onReserve,
}: {
	order: ProductionOrderDetail;
	onReserve: () => void;
}) {
	const canRelease = usePermission("PRODUCTION_ORDER_RELEASE");
	const { unreserve } = useOrderMutations(order.id);
	const [target, setTarget] = useState<Reservation | null>(null);
	const editable = canRelease && isActive(order);

	const columns = resCol.columns([
		resCol.display({
			id: "item",
			header: "Hàng",
			cell: ({ row: { original: r } }) => <ItemCell item={r.item} />,
		}),
		resCol.display({
			id: "lot",
			header: "Lô",
			cell: ({ row: { original: r } }) => <LotCell lot={r.lot} />,
		}),
		resCol.display({
			id: "bin",
			header: "Vị trí",
			cell: ({ row: { original: r } }) => <BinCell bin={r.bin} />,
		}),
		resCol.accessor("qty_base", {
			header: "Lượng giữ",
			meta: numberCell,
			cell: ({ row: { original: r } }) =>
				`${formatNumber(r.qty_base)} ${r.item.base_uom_code}`,
		}),
		resCol.accessor("status", {
			header: "Trạng thái",
			cell: ({ getValue }) => (
				<StatusBadge status={getValue()} map={reservationStatusMap} />
			),
		}),
		resCol.display({
			id: "actions",
			meta: { className: "w-20 text-right" },
			cell: ({ row: { original: r } }) =>
				editable && r.status === "ACTIVE" ? (
					<Button variant="ghost" size="sm" onClick={() => setTarget(r)}>
						Nhả
					</Button>
				) : null,
		}),
	]);

	return (
		<Card>
			<CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
				<div className="space-y-1.5">
					<CardTitle>Giữ hàng</CardTitle>
					<CardDescription>
						Phần tồn giữ riêng cho lệnh: chứng từ khác không xuất được phần này.
						Xuất kho cho lệnh sẽ dùng dần phần giữ.
					</CardDescription>
				</div>
				{editable && (
					<Button variant="outline" onClick={onReserve}>
						<PlusIcon />
						Giữ thêm
					</Button>
				)}
			</CardHeader>
			<CardContent>
				<DataTable
					columns={columns}
					data={order.reservations}
					getRowId={(r) => r.id}
					emptyMessage={
						order.status === "DRAFT"
							? "Phát lệnh để giữ hàng"
							: "Lệnh chưa giữ hàng nào"
					}
				/>
			</CardContent>
			<ConfirmDialog
				open={!!target}
				onOpenChange={(open) => !open && setTarget(null)}
				title="Nhả phần hàng đang giữ?"
				description={
					target
						? `${target.item.code} · lô ${target.lot.lot_code} · ${formatNumber(target.qty_base)} ${target.item.base_uom_code}: chứng từ khác sẽ xuất được phần này.`
						: undefined
				}
				confirmLabel="Nhả"
				destructive
				onConfirm={async () => {
					if (!target) return;
					try {
						await unreserve.mutateAsync(target.id);
						toast.add({ type: "success", title: "Đã nhả hàng" });
					} catch (error) {
						toast.add({ type: "error", title: getErrorMessage(error) });
						throw error;
					}
				}}
			/>
		</Card>
	);
}

// ---------------------------------------------------------------- Xuất / trả

const issueCol = createDataTableColumns<OrderIssue>();
const issueColumns = issueCol.columns([
	issueCol.accessor("issue_number", {
		header: "Số phiếu",
		cell: ({ row: { original: i } }) => (
			<Link
				to="/stock-issues/$issueId"
				params={{ issueId: i.id }}
				className="font-mono text-sm hover:underline"
			>
				{i.issue_number}
			</Link>
		),
	}),
	issueCol.accessor("issued_at", {
		header: "Thời điểm xuất",
		meta: { className: "whitespace-nowrap" },
		cell: ({ getValue }) => formatDateTime(getValue()),
	}),
	issueCol.accessor("line_count", {
		header: "Số dòng",
		meta: numberCell,
	}),
	issueCol.accessor("status", {
		header: "Trạng thái",
		cell: ({ getValue }) => (
			<StatusBadge status={getValue()} map={stockDocStatusMap} />
		),
	}),
]);

/** Phiếu xuất kho của lệnh (Phase 6) + phiếu trả vật tư thừa */
export function IssuesReturnsTab({
	order,
	onReturn,
}: {
	order: ProductionOrderDetail;
	onReturn: () => void;
}) {
	const canIssue = usePermission("STOCK_ISSUE_CREATE");
	const canReturn = usePermission("PRODUCTION_ORDER_UPDATE");
	const active = isActive(order);
	const hasIssued = order.materials.some(
		(m) => Number(m.net_issued_qty_base) > 0,
	);

	return (
		<div className="space-y-6">
			<Card>
				<CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
					<div className="space-y-1.5">
						<CardTitle>Phiếu xuất nguyên vật liệu</CardTitle>
						<CardDescription>
							Phiếu xuất kho loại sản xuất gắn lệnh này. Ghi sổ phiếu đầu tiên
							chuyển lệnh sang đang sản xuất.
						</CardDescription>
					</div>
					{active && canIssue && (
						<Link
							to="/stock-issues/new"
							search={{
								issue_type: "PRODUCTION",
								production_order_id: order.id,
							}}
							className={buttonVariants({ variant: "outline" })}
						>
							<PlusIcon />
							Tạo phiếu xuất
						</Link>
					)}
				</CardHeader>
				<CardContent>
					<DataTable
						columns={issueColumns}
						data={order.issues}
						getRowId={(i) => i.id}
						emptyMessage="Chưa có phiếu xuất nào"
					/>
				</CardContent>
			</Card>

			<Card>
				<CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
					<div className="space-y-1.5">
						<CardTitle>Phiếu trả vật tư</CardTitle>
						<CardDescription>
							Trả phần nguyên vật liệu đã xuất mà không dùng về kho (ghi sổ ngay
							khi lập).
						</CardDescription>
					</div>
					{active && canReturn && (
						<Button
							variant="outline"
							disabled={!hasIssued}
							title={hasIssued ? undefined : "Lệnh chưa xuất vật tư nào"}
							onClick={onReturn}
						>
							<Undo2Icon />
							Trả vật tư
						</Button>
					)}
				</CardHeader>
				<CardContent className="space-y-4">
					{order.returns.length === 0 ? (
						<p className="py-6 text-center text-sm text-muted-foreground">
							Chưa có phiếu trả nào
						</p>
					) : (
						order.returns.map((r) => (
							<ReturnBlock
								key={r.id}
								order={order}
								ret={r}
								canCancel={canReturn && active}
							/>
						))
					)}
				</CardContent>
			</Card>
		</div>
	);
}

function ReturnBlock({
	order,
	ret,
	canCancel,
}: {
	order: ProductionOrderDetail;
	ret: ProductionReturn;
	canCancel: boolean;
}) {
	const { cancelReturn } = useOrderMutations(order.id);
	const [open, setOpen] = useState(false);
	return (
		<div className="rounded-2xl border p-4">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<div className="flex flex-wrap items-center gap-2">
					<span className="font-mono font-medium">{ret.return_number}</span>
					<StatusBadge status={ret.status} map={stockDocStatusMap} />
					<span className="text-sm text-muted-foreground">
						{formatDateTime(ret.returned_at)} ·{" "}
						{ret.created_by.username ?? ret.created_by.email}
					</span>
				</div>
				{canCancel && ret.status === "POSTED" && (
					<Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
						Huỷ phiếu trả
					</Button>
				)}
			</div>
			{ret.cancel_reason && (
				<p className="mt-1 text-xs text-destructive">
					Lý do huỷ: {ret.cancel_reason}
				</p>
			)}
			{ret.notes && (
				<p className="mt-1 text-xs text-muted-foreground">{ret.notes}</p>
			)}
			<div className="mt-3 overflow-hidden rounded-xl border">
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead>Hàng</TableHead>
							<TableHead>Lô</TableHead>
							<TableHead>Vị trí nhận</TableHead>
							<TableHead className="text-right">Lượng</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{ret.lines.map((l) => (
							<TableRow key={l.id}>
								<TableCell>
									<ItemCell item={l.item} notes={l.notes} />
								</TableCell>
								<TableCell>
									<LotCell lot={l.lot} />
								</TableCell>
								<TableCell>
									<BinCell bin={l.bin} />
								</TableCell>
								<TableCell className="text-right whitespace-nowrap tabular-nums">
									{formatNumber(l.qty)} {l.uom_code}
								</TableCell>
							</TableRow>
						))}
					</TableBody>
				</Table>
			</div>
			<ConfirmDialog
				open={open}
				onOpenChange={setOpen}
				title={`Huỷ phiếu trả ${ret.return_number}?`}
				description="Đảo lại bút toán trả: hàng được tính là đã xuất cho lệnh. Không huỷ được nếu phần hàng trả đã bị xuất / chuyển bớt."
				confirmLabel="Huỷ phiếu trả"
				cancelLabel="Không huỷ"
				destructive
				reason="required"
				reasonLabel="Lý do huỷ"
				reasonMaxLength={1000}
				onConfirm={async (reason) => {
					try {
						await cancelReturn.mutateAsync({ returnId: ret.id, reason });
						toast.add({ type: "success", title: "Đã huỷ phiếu trả" });
					} catch (error) {
						toast.add({ type: "error", title: getErrorMessage(error) });
						throw error;
					}
				}}
			/>
		</div>
	);
}

// ---------------------------------------------------------------- Thành phẩm

/** Phiếu nhập lô ra khi hoàn thành lệnh */
export function ReceiptTab({ order }: { order: ProductionOrderDetail }) {
	const receipt = order.receipt;
	if (!receipt)
		return (
			<Card>
				<CardContent className="py-10 text-center text-sm text-muted-foreground">
					Lô ra <span className="font-mono">{order.batch_no}</span> được nhập
					kho khi hoàn thành lệnh (nhập HSD, số lô thị trường, số thùng ở hộp
					thoại Hoàn thành; chia thùng lại được sau ở trang lô).
				</CardContent>
			</Card>
		);
	return (
		<Card>
			<CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
				<div className="space-y-1.5">
					<CardTitle>
						Phiếu nhập thành phẩm{" "}
						<span className="font-mono">{receipt.receipt_number}</span>
					</CardTitle>
					<CardDescription>
						{formatDateTime(receipt.received_at)} ·{" "}
						{receipt.created_by.username ?? receipt.created_by.email}
					</CardDescription>
				</div>
				<PrintLotPackagesButton lotIds={[receipt.lot.id]} />
			</CardHeader>
			<CardContent>
				<dl className="grid gap-4 sm:grid-cols-3">
					<InfoItem label="Lô ra">
						<LotCell lot={receipt.lot} />
					</InfoItem>
					<InfoItem label="Vị trí nhập">
						<BinCell bin={receipt.bin} />
					</InfoItem>
					<InfoItem label="Lượng nhập">
						{formatNumber(receipt.qty)} {receipt.uom_code}
						{receipt.uom_code !== order.item.base_uom_code && (
							<div className="text-xs text-muted-foreground">
								= {formatNumber(receipt.qty_base)} {order.item.base_uom_code}
							</div>
						)}
					</InfoItem>
					<InfoItem label="NSX">{formatDate(receipt.mfg_date)}</InfoItem>
					<InfoItem label="HSD">
						{formatPartialDate(receipt.lot.expiry_date)}
					</InfoItem>
					<InfoItem label="Số lô thị trường">
						{order.market_lot_code ? (
							<Link
								to="/market-lots/$code"
								params={{ code: order.market_lot_code }}
								search={{ item_id: order.item.id }}
								className="font-mono hover:underline"
							>
								{order.market_lot_code}
							</Link>
						) : (
							"—"
						)}
					</InfoItem>
					<InfoItem label="Giá vốn / đơn vị chính">
						{formatUnitCost(receipt.unit_cost_vnd)}
					</InfoItem>
					{receipt.notes && (
						<InfoItem label="Ghi chú">{receipt.notes}</InfoItem>
					)}
				</dl>
			</CardContent>
		</Card>
	);
}
