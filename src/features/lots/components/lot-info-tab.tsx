import { useForm } from "@tanstack/react-form";
import { Link } from "@tanstack/react-router";
import {
	ArrowRightLeftIcon,
	CalendarClockIcon,
	Link2Icon,
	PackageMinusIcon,
	SlidersHorizontalIcon,
} from "lucide-react";
import * as z from "zod";
import type { LotBalance, LotDetail, LotStatusEvent } from "#/api/lot-api";
import type { VendorLotRef } from "#/api/stock-types";
import {
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { FormDialog } from "#/components/common/form-dialog";
import { FormField, TextFormField } from "#/components/common/form-fields";
import { InfoItem } from "#/components/common/info-item";
import { StatusBadge } from "#/components/common/status-badge";
import { Badge } from "#/components/ui/badge";
import { Button, buttonVariants } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { toast } from "#/components/ui/toast";
import { Can, usePermission } from "#/features/auth/permissions";
import { DocLink } from "#/features/stock-docs/components/doc-link";
import { BinCell } from "#/features/stock-docs/components/line-cells";
import { lotStatusMap } from "#/features/stock-docs/constants";
import { LotCostCard } from "#/features/vendor-invoices/components/lot-cost-card";
import { VendorLotCombobox } from "#/features/vendor-lots/components/vendor-lot-combobox";
import { binTypeMap } from "#/features/warehouse/constants";
import { useDialogState } from "#/hooks/use-dialog-state";
import { applyServerErrors } from "#/lib/form-errors";
import {
	formatDate,
	formatDateTime,
	formatMoney,
	formatNumber,
	todayVN,
	userName,
} from "#/lib/format";
import { formatPartialDate } from "#/lib/partial-date";
import { cn } from "#/lib/utils";
import { useLotMutations } from "../hooks";

export function LotInfoTab({ lot }: { lot: LotDetail }) {
	return (
		<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
			<div className="min-w-0 space-y-6">
				<LotSummaryCard lot={lot} />
				<LotBalancesCard lot={lot} />
			</div>
			<div className="space-y-6">
				<QcHistoryCard events={lot.qc_events} />
				<LotCostCard lotId={lot.id} baseUomCode={lot.item.base_uom_code} />
			</div>
		</div>
	);
}

function LotSummaryCard({ lot }: { lot: LotDetail }) {
	const canQc = usePermission("LOT_QC");
	const canUpdate = usePermission("LOT_UPDATE");
	const vendorLotDialog = useDialogState<never>();
	const retestDialog = useDialogState<never>();
	const base = lot.item.base_uom_code;
	// BE: lô đã qua QC chỉ gắn được lô NCC lần đầu, không đổi / gỡ được
	const vendorLotLocked = !!lot.vendor_lot && lot.status !== "QUARANTINE";
	const retestOverdue = !!lot.retest_date && lot.retest_date <= todayVN();

	return (
		<Card>
			<CardHeader>
				<CardTitle>Thông tin lô</CardTitle>
			</CardHeader>
			<CardContent>
				<dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
					<InfoItem label="Hàng hoá">
						{lot.item.code} — {lot.item.name}
					</InfoItem>
					<InfoItem label="Tồn hiện tại">
						<span className="font-medium">
							{formatNumber(lot.qty_base)} {base}
						</span>
					</InfoItem>
					<InfoItem label="Giá vốn / đơn vị">
						{formatMoney(lot.unit_cost_vnd, "VND")} / {base}
					</InfoItem>
					<InfoItem label="Chứng từ nguồn">
						{lot.source ? <DocLink doc={lot.source} /> : "—"}
						{/* Lô ra của lệnh SX: mã lô = số lô ra → tìm lệnh theo số lô */}
						{lot.source?.kind === "PRODUCTION_RECEIPT" && (
							<Can perm="PRODUCTION_ORDER_VIEW">
								<Link
									to="/production-orders"
									search={{ q: lot.lot_code }}
									className="block text-xs text-muted-foreground hover:underline"
								>
									Xem lệnh sản xuất →
								</Link>
							</Can>
						)}
					</InfoItem>
					<InfoItem label="Ngày nhận">
						{formatDateTime(lot.received_at)}
					</InfoItem>
					<InfoItem label="Hạn dùng">
						<span
							className={cn(lot.is_expired && "font-medium text-destructive")}
						>
							{formatPartialDate(lot.expiry_date)}
							{lot.is_expired && " (đã hết hạn)"}
						</span>
					</InfoItem>
					{lot.mfg_date && (
						<InfoItem label="Ngày sản xuất">
							{formatDate(lot.mfg_date)}
						</InfoItem>
					)}
					<InfoItem label="Lô NCC" className="sm:col-span-2">
						<div className="flex flex-wrap items-center gap-2">
							<VendorLotSummary vendorLot={lot.vendor_lot} />
							{canUpdate && (
								<Button
									variant="ghost"
									size="sm"
									disabled={vendorLotLocked}
									title={
										vendorLotLocked
											? "Lô đã qua QC: không đổi / gỡ lô NCC được"
											: undefined
									}
									onClick={vendorLotDialog.openCreate}
								>
									<Link2Icon />
									{lot.vendor_lot ? "Đổi" : "Gắn lô NCC"}
								</Button>
							)}
						</div>
					</InfoItem>
					{lot.status === "RELEASED" && (
						<InfoItem label="Ngày kiểm lại">
							<div className="flex flex-wrap items-center gap-2">
								<span
									className={cn(
										retestOverdue &&
											"font-medium text-amber-700 dark:text-amber-400",
									)}
								>
									{lot.retest_date ? formatDate(lot.retest_date) : "—"}
									{retestOverdue && " (đến hạn)"}
								</span>
								{canQc && (
									<Button
										variant="ghost"
										size="sm"
										onClick={retestDialog.openCreate}
									>
										<CalendarClockIcon />
										Sửa
									</Button>
								)}
							</div>
						</InfoItem>
					)}
					{lot.released_at && (
						<InfoItem label="Duyệt QC gần nhất">
							{userName(lot.released_by)} · {formatDateTime(lot.released_at)}
						</InfoItem>
					)}
					{lot.rejected_at && (
						<InfoItem label="Không đạt gần nhất">
							{userName(lot.rejected_by)} · {formatDateTime(lot.rejected_at)}
						</InfoItem>
					)}
					{lot.qc_notes && (
						<InfoItem label="Ghi chú QC" className="sm:col-span-full">
							<span className="whitespace-pre-line">{lot.qc_notes}</span>
						</InfoItem>
					)}
				</dl>
			</CardContent>

			<VendorLotAttachDialog
				key={`vl-${vendorLotDialog.key}`}
				open={vendorLotDialog.open}
				onOpenChange={vendorLotDialog.onOpenChange}
				lot={lot}
			/>
			<RetestDateDialog
				key={`rt-${retestDialog.key}`}
				open={retestDialog.open}
				onOpenChange={retestDialog.onOpenChange}
				lot={lot}
			/>
		</Card>
	);
}

function VendorLotSummary({ vendorLot }: { vendorLot: VendorLotRef | null }) {
	if (!vendorLot)
		return <span className="text-muted-foreground">Chưa gắn</span>;
	return (
		<span className="flex flex-wrap items-center gap-2">
			<Link
				to="/vendor-lots/$vendorLotId"
				params={{ vendorLotId: vendorLot.id }}
				className="font-mono hover:underline"
			>
				{vendorLot.vendor_lot_code}
			</Link>
			<span className="text-xs text-muted-foreground">
				{vendorLot.vendor?.code ?? "Mua lẻ"}
				{vendorLot.manufacturer && ` · ${vendorLot.manufacturer}`}
			</span>
			{vendorLot.has_coa ? (
				<Badge variant="outline">Có COA</Badge>
			) : (
				<Badge variant="outline" className="text-amber-700 dark:text-amber-400">
					Chưa COA
				</Badge>
			)}
		</span>
	);
}

function VendorLotAttachDialog({
	open,
	onOpenChange,
	lot,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	lot: LotDetail;
}) {
	const { setVendorLot } = useLotMutations(lot.id);
	const form = useForm({
		defaultValues: { vendor_lot: lot.vendor_lot as VendorLotRef | null },
		onSubmit: async ({ value }) => {
			const next = value.vendor_lot?.id ?? null;
			try {
				if (next !== (lot.vendor_lot?.id ?? null))
					await setVendorLot.mutateAsync(next);
				toast.add({
					type: "success",
					title: next ? "Đã gắn lô NCC" : "Đã gỡ lô NCC",
				});
				onOpenChange(false);
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});
	return (
		<FormDialog
			open={open}
			onOpenChange={onOpenChange}
			form={form}
			title={`Lô NCC của lô ${lot.lot_code}`}
			description="Chỉ chọn được lô NCC của cùng hàng; lô NCC phải cùng NCC với phiếu nhập. Sau khi lô qua QC không đổi / gỡ được."
			submitLabel="Lưu"
		>
			<form.Field name="vendor_lot">
				{(field) => (
					<FormField field={field} label="Lô NCC">
						<VendorLotCombobox
							id={field.name}
							itemId={lot.item.id}
							value={field.state.value}
							onChange={field.handleChange}
							clearable
						/>
					</FormField>
				)}
			</form.Field>
		</FormDialog>
	);
}

function RetestDateDialog({
	open,
	onOpenChange,
	lot,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	lot: LotDetail;
}) {
	const { setRetestDate } = useLotMutations(lot.id);
	const form = useForm({
		defaultValues: { retest_date: lot.retest_date ?? "" },
		validators: {
			onSubmit: z.object({
				retest_date: z
					.string()
					.refine((v) => !v || v > todayVN(), "Ngày kiểm lại phải sau hôm nay"),
			}),
		},
		onSubmit: async ({ value }) => {
			try {
				await setRetestDate.mutateAsync(value.retest_date || null);
				toast.add({ type: "success", title: "Đã cập nhật ngày kiểm lại" });
				onOpenChange(false);
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});
	return (
		<FormDialog
			open={open}
			onOpenChange={onOpenChange}
			form={form}
			title="Ngày kiểm lại"
			description="Bỏ trống để huỷ ngày kiểm lại."
			submitLabel="Lưu"
		>
			<form.Field name="retest_date">
				{(field) => (
					<TextFormField field={field} label="Ngày kiểm lại" type="date" />
				)}
			</form.Field>
		</FormDialog>
	);
}

const balanceCol = createDataTableColumns<LotBalance>();

function LotBalancesCard({ lot }: { lot: LotDetail }) {
	const base = lot.item.base_uom_code;
	const columns = balanceCol.columns([
		balanceCol.display({
			id: "bin",
			header: "Vị trí",
			cell: ({ row: { original: b } }) => <BinCell bin={b.bin} />,
		}),
		balanceCol.display({
			id: "bin_type",
			header: "Loại vị trí",
			cell: ({ row: { original: b } }) => (
				<StatusBadge status={b.bin.bin_type} map={binTypeMap} />
			),
		}),
		balanceCol.accessor("qty_base", {
			header: "Tồn",
			meta: {
				className: "text-right whitespace-nowrap",
				headerClassName: "text-right",
			},
			cell: ({ getValue }) => `${formatNumber(getValue())} ${base}`,
		}),
		balanceCol.accessor("value_vnd", {
			header: "Giá trị",
			meta: {
				className: "text-right whitespace-nowrap",
				headerClassName: "text-right",
			},
			cell: ({ getValue }) => formatMoney(getValue(), "VND"),
		}),
		balanceCol.accessor("updated_at", {
			header: "Cập nhật",
			meta: { className: "whitespace-nowrap text-muted-foreground" },
			cell: ({ getValue }) => formatDateTime(getValue()),
		}),
	]);
	const hasStock = lot.balances.length > 0;
	const action = buttonVariants({ variant: "outline", size: "sm" });
	return (
		<Card>
			<CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
				<div className="space-y-1.5">
					<CardTitle>Tồn theo vị trí</CardTitle>
					{lot.status === "RELEASED" &&
						lot.balances.some((b) => b.bin.bin_type === "TEMPORARY") && (
							<CardDescription className="text-amber-700 dark:text-amber-400">
								Lô đã duyệt nhưng còn hàng ở vị trí tạm trữ — cần chuyển vào vị
								trí lưu trữ.
							</CardDescription>
						)}
				</div>
				{/* Tạo phiếu kho cho lô này (điền sẵn lô) */}
				<div className="flex flex-wrap gap-2">
					{hasStock && (
						<Can perm="STOCK_TRANSFER_CREATE">
							<Link
								to="/stock-transfers/new"
								search={{ lot_ids: lot.id }}
								className={action}
							>
								<ArrowRightLeftIcon />
								Chuyển kho
							</Link>
						</Can>
					)}
					{hasStock && (
						<Can perm="STOCK_ISSUE_CREATE">
							<Link
								to="/stock-issues/new"
								search={{ lot_id: lot.id }}
								className={action}
							>
								<PackageMinusIcon />
								Xuất kho
							</Link>
						</Can>
					)}
					<Can perm="STOCK_ADJUSTMENT_CREATE">
						<Link
							to="/stock-adjustments/new"
							search={{ lot_id: lot.id }}
							className={action}
						>
							<SlidersHorizontalIcon />
							Điều chỉnh
						</Link>
					</Can>
				</div>
			</CardHeader>
			<CardContent>
				<DataTable
					columns={columns}
					data={lot.balances}
					getRowId={(b) => b.bin.id}
					emptyMessage="Lô không còn tồn ở vị trí nào."
				/>
			</CardContent>
		</Card>
	);
}

function QcHistoryCard({ events }: { events: LotStatusEvent[] }) {
	return (
		<Card>
			<CardHeader>
				<CardTitle>Lịch sử QC</CardTitle>
			</CardHeader>
			<CardContent>
				<ol className="relative space-y-4 border-l pl-4">
					{[...events].reverse().map((event) => (
						<li key={event.id} className="text-sm">
							<span className="absolute -left-1.5 mt-1.5 size-3 rounded-full border-2 border-background bg-muted-foreground/40" />
							<div className="flex flex-wrap items-center gap-1.5">
								{event.from_status ? (
									<>
										<StatusBadge
											status={event.from_status}
											map={lotStatusMap}
										/>
										<span className="text-muted-foreground">→</span>
									</>
								) : (
									<span className="text-muted-foreground">Tạo lô:</span>
								)}
								<StatusBadge status={event.to_status} map={lotStatusMap} />
							</div>
							<div className="mt-1 text-xs text-muted-foreground">
								{userName(event.created_by)} ·{" "}
								{formatDateTime(event.created_at)}
							</div>
							{event.notes && (
								<div className="mt-1 rounded-xl bg-muted/50 px-3 py-2 text-xs whitespace-pre-line">
									{event.notes}
								</div>
							)}
						</li>
					))}
				</ol>
			</CardContent>
		</Card>
	);
}
