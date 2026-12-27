import { useForm } from "@tanstack/react-form";
import { Link } from "@tanstack/react-router";
import {
	ArrowRightLeftIcon,
	CalendarClockIcon,
	DownloadIcon,
	Link2Icon,
	PackageMinusIcon,
	PencilIcon,
	SlidersHorizontalIcon,
} from "lucide-react";
import * as z from "zod";
import globalServices from "#/api/global";
import type {
	LotBalance,
	LotDetail,
	LotReevaluation,
	LotStatusEvent,
	LotTest,
	ReevaluationResult,
} from "#/api/lot-api";
import type { UserRef, VendorLotRef } from "#/api/stock-types";
import {
	HistoryCard,
	Timeline,
	TimelineItem,
} from "#/components/common/audit-timeline";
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
import { MarketLotCodeDialog } from "#/features/market-lots/components/market-lot-code-dialog";
import {
	DeviationsCard,
	LotComplaintsCard,
} from "#/features/quality/cases/case-cards";
import {
	LotReportsCard,
	ReleaseCheckCard,
} from "#/features/quality/components/lot-quality-cards";
import { DocLink } from "#/features/stock-docs/components/doc-link";
import { BinCell } from "#/features/stock-docs/components/line-cells";
import { lotStatusMap } from "#/features/stock-docs/constants";
import { LotCostCard } from "#/features/vendor-invoices/components/lot-cost-card";
import { VendorLotCombobox } from "#/features/vendor-lots/components/vendor-lot-combobox";
import { binTypeMap } from "#/features/warehouse/constants";
import { useDialogState } from "#/hooks/use-dialog-state";
import { openSignedUrl } from "#/lib/download";
import { applyServerErrors } from "#/lib/form-errors";
import {
	formatDate,
	formatDateTime,
	formatMoney,
	formatNumber,
	formatUnitCost,
	todayVN,
	userName,
} from "#/lib/format";
import { formatPartialDate } from "#/lib/partial-date";
import { cn } from "#/lib/utils";
import { useLotMutations } from "../hooks";
import {
	reevaluationMethodLabels,
	reevaluationResultLabels,
} from "./reevaluate-dialog";

export function LotInfoTab({ lot }: { lot: LotDetail }) {
	return (
		<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
			<div className="min-w-0 space-y-6">
				<LotSummaryCard lot={lot} />
				<LotBalancesCard lot={lot} />
			</div>
			<div className="space-y-6">
				<ReleaseCheckCard lot={lot} />
				<LotReportsCard lot={lot} />
				<DeviationsCard lot_id={lot.id} />
				<LotComplaintsCard lotId={lot.id} />
				{lot.tests.length > 0 && <TestsCard lot={lot} />}
				{lot.reevaluations.length > 0 && <ReevaluationsCard lot={lot} />}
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
	const datesDialog = useDialogState<never>();
	const marketLotDialog = useDialogState<never>();
	const { setMarketLotCode } = useLotMutations(lot.id);
	const produced = !!lot.production_order_id;
	const base = lot.item.base_uom_code;
	const vendorLotLocked =
		(!!lot.vendor_lot && lot.status !== "QUARANTINE") || lot.expiry_extended;
	const extensions = lot.reevaluations.filter((r) => r.new_expiry_date).length;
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
						{formatUnitCost(lot.unit_cost_vnd)} / {base}
					</InfoItem>
					<InfoItem label="Chứng từ nguồn">
						{lot.source ? <DocLink doc={lot.source} /> : "—"}
						{lot.production_order_id && (
							<Can perm="PRODUCTION_ORDER_VIEW">
								<Link
									to="/production-orders/$orderId"
									params={{ orderId: lot.production_order_id }}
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
						<span className="flex flex-wrap items-center gap-2">
							<span
								className={cn(lot.is_expired && "font-medium text-destructive")}
							>
								{formatPartialDate(lot.expiry_date)}
								{lot.is_expired && " (đã hết hạn)"}
							</span>
							{lot.expiry_extended && (
								<Badge variant="outline">
									Đã gia hạn{extensions > 1 ? ` ${extensions} lần` : ""}
								</Badge>
							)}
							{produced && canQc && (
								<Button
									variant="ghost"
									size="sm"
									onClick={datesDialog.openCreate}
								>
									<CalendarClockIcon />
									Sửa NSX / HSD
								</Button>
							)}
						</span>
					</InfoItem>
					{lot.expiry_extended && lot.vendor_lot?.expiry_date && (
						<InfoItem label="HSD gốc (lô NCC)">
							{formatPartialDate(lot.vendor_lot.expiry_date)}
						</InfoItem>
					)}
					{lot.mfg_date && (
						<InfoItem label="Ngày sản xuất">
							{formatDate(lot.mfg_date)}
						</InfoItem>
					)}
					{produced && (
						<InfoItem label="Số lô thị trường">
							<span className="flex flex-wrap items-center gap-2">
								{lot.market_lot_code ? (
									<Link
										to="/market-lots/$code"
										params={{ code: lot.market_lot_code }}
										search={{ item_id: lot.item.id }}
										className="font-mono hover:underline"
									>
										{lot.market_lot_code}
									</Link>
								) : (
									<span className="text-muted-foreground">Chưa có</span>
								)}
								{canUpdate && (
									<Button
										variant="ghost"
										size="sm"
										onClick={marketLotDialog.openCreate}
									>
										<PencilIcon />
										{lot.market_lot_code ? "Đổi" : "Đặt"}
									</Button>
								)}
							</span>
						</InfoItem>
					)}
					{!produced && (
						<InfoItem label="Lô NCC" className="sm:col-span-2">
							<div className="flex flex-wrap items-center gap-2">
								<VendorLotSummary vendorLot={lot.vendor_lot} />
								{canUpdate && (
									<Button
										variant="ghost"
										size="sm"
										disabled={vendorLotLocked}
										title={
											lot.expiry_extended
												? "Lô đã gia hạn HSD: không đổi / gỡ lô NCC được"
												: vendorLotLocked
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
					)}
					{(lot.status === "RELEASED" ||
						(lot.status === "RETEST" && !!lot.retest_date)) && (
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
								{canQc && lot.status === "RELEASED" && (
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
						<InfoItem
							label={
								lot.release_basis === "QC"
									? "Duyệt QC gần nhất"
									: "Kho tiếp nhận"
							}
						>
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
			{produced && (
				<LotDatesDialog
					key={`dt-${datesDialog.key}`}
					open={datesDialog.open}
					onOpenChange={datesDialog.onOpenChange}
					lot={lot}
				/>
			)}
			{produced && (
				<MarketLotCodeDialog
					key={`ml-${marketLotDialog.key}`}
					open={marketLotDialog.open}
					onOpenChange={marketLotDialog.onOpenChange}
					title={`Số lô thị trường — lô ${lot.lot_code}`}
					description="Chỉ đổi được khi lô chưa có phiếu xuất bán đã ghi sổ."
					current={lot.market_lot_code}
					onSave={(code) => setMarketLotCode.mutateAsync(code)}
				/>
			)}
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
				{vendorLot.origin && ` · Xuất xứ ${vendorLot.origin}`}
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

function LotDatesDialog({
	open,
	onOpenChange,
	lot,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	lot: LotDetail;
}) {
	const { setDates } = useLotMutations(lot.id);
	const form = useForm({
		defaultValues: {
			mfg_date: lot.mfg_date ?? "",
			expiry_date:
				lot.expiry_date && lot.expiry_date.length === 10 ? lot.expiry_date : "",
		},
		validators: {
			onSubmit: z
				.object({
					mfg_date: z.iso.date("Vui lòng chọn NSX"),
					expiry_date: z.string(),
				})
				.refine((v) => !v.expiry_date || v.expiry_date > v.mfg_date, {
					path: ["expiry_date"],
					message: "HSD phải sau NSX",
				}),
		},
		onSubmit: async ({ value }) => {
			try {
				await setDates.mutateAsync({
					mfg_date: value.mfg_date,
					expiry_date: value.expiry_date || null,
				});
				toast.add({ type: "success", title: "Đã cập nhật NSX / HSD" });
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
			title={`NSX / HSD lô ${lot.lot_code}`}
			description={`NSX không sau ngày nhập kho (${formatDate(lot.received_at)}). Bỏ trống HSD = lô không có hạn.`}
			submitLabel="Lưu"
		>
			<div className="grid gap-4 sm:grid-cols-2">
				<form.Field name="mfg_date">
					{(field) => (
						<TextFormField field={field} label="NSX" type="date" required />
					)}
				</form.Field>
				<form.Field name="expiry_date">
					{(field) => <TextFormField field={field} label="HSD" type="date" />}
				</form.Field>
			</div>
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
		<HistoryCard title="Lịch sử QC">
			<Timeline>
				{[...events].reverse().map((event) => (
					<TimelineItem
						key={event.id}
						title={
							event.from_status ? (
								<>
									<StatusBadge status={event.from_status} map={lotStatusMap} />
									<span className="text-muted-foreground">→</span>
									<StatusBadge status={event.to_status} map={lotStatusMap} />
								</>
							) : (
								<>
									<span className="text-muted-foreground">Tạo lô:</span>
									<StatusBadge status={event.to_status} map={lotStatusMap} />
								</>
							)
						}
						by={event.created_by}
						at={event.created_at}
						note={event.notes}
					/>
				))}
			</Timeline>
		</HistoryCard>
	);
}

function TestsCard({ lot }: { lot: LotDetail }) {
	return (
		<HistoryCard title="Kết quả kiểm nghiệm">
			<Timeline>
				{lot.tests.map((t) => (
					<TestItem key={t.id} lotId={lot.id} test={t} />
				))}
			</Timeline>
		</HistoryCard>
	);
}

function TestItem({ lotId, test: t }: { lotId: string; test: LotTest }) {
	return (
		<EvidenceItem
			result={t.result}
			by={t.created_by}
			at={t.created_at}
			details={[
				t.lab_name,
				t.report_no && `Số ${t.report_no}`,
				`Ngày kiểm ${formatDate(t.tested_on)}`,
			]}
			notes={t.notes}
			fileName={t.file.original_name}
			onDownload={() => globalServices.lot.downloadTestFile(lotId, t.id)}
		/>
	);
}

function ReevaluationsCard({ lot }: { lot: LotDetail }) {
	return (
		<HistoryCard title="Đánh giá lại">
			<Timeline>
				{[...lot.reevaluations].reverse().map((r) => (
					<ReevaluationItem key={r.id} lotId={lot.id} reevaluation={r} />
				))}
			</Timeline>
		</HistoryCard>
	);
}

function ReevaluationItem({
	lotId,
	reevaluation: r,
}: {
	lotId: string;
	reevaluation: LotReevaluation;
}) {
	return (
		<EvidenceItem
			result={r.result}
			label={reevaluationMethodLabels[r.method]}
			by={r.created_by}
			at={r.created_at}
			details={[
				r.lab_name,
				r.report_no && `Số ${r.report_no}`,
				`Ngày kiểm ${formatDate(r.tested_on)}`,
				r.new_expiry_date &&
					`HSD ${r.old_expiry_date ? formatDate(r.old_expiry_date) : "—"} → ${formatDate(r.new_expiry_date)}`,
				r.new_retest_date && `Kiểm lại ${formatDate(r.new_retest_date)}`,
			]}
			notes={r.notes}
			fileName={r.file.original_name}
			onDownload={() =>
				globalServices.lot.downloadReevaluationFile(lotId, r.id)
			}
		/>
	);
}

function EvidenceItem({
	result,
	label,
	by,
	at,
	details,
	notes,
	fileName,
	onDownload,
}: {
	result: ReevaluationResult;
	label?: string;
	by: UserRef;
	at: string;
	details: (string | null)[];
	notes: string | null;
	fileName: string;
	onDownload: Parameters<typeof openSignedUrl>[0];
}) {
	return (
		<li className="text-sm">
			<span className="absolute -left-1.5 mt-1.5 size-3 rounded-full border-2 border-background bg-muted-foreground/40" />
			<div className="flex flex-wrap items-center gap-1.5">
				<Badge variant={result === "PASS" ? "outline" : "destructive"}>
					{reevaluationResultLabels[result]}
				</Badge>
				{label && <span className="text-muted-foreground">{label}</span>}
			</div>
			<div className="mt-1 text-xs text-muted-foreground">
				{userName(by)} · {formatDateTime(at)}
			</div>
			<div className="mt-1 space-y-1 rounded-xl bg-muted/50 px-3 py-2 text-xs">
				<div>{details.filter(Boolean).join(" · ")}</div>
				{notes && <div className="whitespace-pre-line">{notes}</div>}
				<Button
					variant="link"
					size="sm"
					className="h-auto p-0 text-xs"
					onClick={() => openSignedUrl(onDownload)}
				>
					<DownloadIcon />
					{fileName}
				</Button>
			</div>
		</li>
	);
}
