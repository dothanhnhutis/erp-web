import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckIcon, FileTextIcon, PenLineIcon, XIcon } from "lucide-react";
import { useMemo } from "react";
import * as z from "zod";
import globalServices from "#/api/global";
import type { MaterialReceiptRow } from "#/api/material-receipt-report-api";
import {
	copyAction,
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { MonthPicker } from "#/components/common/date-pickers";
import { ExportButton } from "#/components/common/export-button";
import { LoadError } from "#/components/common/load-error";
import { PageHeader } from "#/components/common/page-header";
import { WarningBox } from "#/components/common/warning-box";
import { Button } from "#/components/ui/button";
import { requirePermission } from "#/features/auth/guards";
import {
	formatPeriod,
	PERIOD_RE,
} from "#/features/inventory-periods/constants";
import { RowFixLink } from "#/features/material-receipt-report/components/row-fix-link";
import { SignersDialog } from "#/features/material-receipt-report/components/signers-dialog";
import {
	rowIssueLabels,
	rowIssues,
	summarizeIssues,
} from "#/features/material-receipt-report/issues";
import {
	materialReceiptReportQueryOptions,
	reportSignersQueryOptions,
} from "#/features/material-receipt-report/queries";
import { numberCell } from "#/features/stock-reports/components/stock-card-table";
import { useDialogState } from "#/hooks/use-dialog-state";
import { formatNumber, todayVN } from "#/lib/format";
import { formatPartialDate } from "#/lib/partial-date";

const searchSchema = z.object({
	month: z.string().regex(PERIOD_RE).optional().catch(undefined),
	incomplete: z.boolean().optional().catch(undefined),
});
type Search = z.infer<typeof searchSchema>;

const thisMonth = () => todayVN().slice(0, 7);

export const Route = createFileRoute("/_adminLayout/reports/material-receipts")(
	{
		validateSearch: searchSchema,
		beforeLoad: ({ context, location }) =>
			requirePermission(context.queryClient, location, "GOODS_RECEIPT_VIEW"),
		loaderDeps: ({ search }) => ({ month: search.month }),
		loader: ({ context, deps }) => {
			void context.queryClient.prefetchQuery(
				materialReceiptReportQueryOptions(deps.month ?? thisMonth()),
			);
			void context.queryClient.prefetchQuery(reportSignersQueryOptions);
		},
		component: MaterialReceiptsPage,
	},
);

const wrap = "max-w-56 whitespace-normal break-words";
const center = { className: "text-center", headerClassName: "text-center" };

const col = createDataTableColumns<MaterialReceiptRow>();
const columns = col.columns([
	col.accessor("line_no", {
		header: "STT",
		meta: { className: "text-muted-foreground tabular-nums" },
	}),
	col.accessor("received_on", {
		header: "Ngày",
		meta: { className: "whitespace-nowrap tabular-nums" },
		cell: ({ getValue }) => formatPartialDate(getValue()),
	}),
	col.accessor("name", {
		header: "Tên nguyên liệu",
		meta: { className: wrap, mobile: "title" },
		cell: ({ row: { original: r } }) => (
			<div>
				<div className="font-medium">{r.name}</div>
				<div className="text-xs text-muted-foreground">
					<span className="font-mono">{r.item.code}</span> ·{" "}
					<Link
						to="/goods-receipts/$grId"
						params={{ grId: r.receipt.id }}
						className="font-mono hover:underline"
						onClick={(e) => e.stopPropagation()}
					>
						{r.receipt.gr_number}
					</Link>
				</div>
			</div>
		),
	}),
	col.accessor("vendor_name", {
		header: "Nhà cung cấp",
		meta: { className: wrap },
	}),
	col.accessor("manufacturer", {
		header: "Nhà sản xuất",
		meta: { className: wrap },
		cell: ({ getValue }) => getValue() ?? "—",
	}),
	col.accessor("uom_code", { header: "ĐVT" }),
	col.accessor("vendor_lot_code", {
		header: "Số lô",
		meta: {
			className: "max-w-44 whitespace-normal break-all font-mono text-xs",
		},
		cell: ({ getValue }) => getValue() ?? "—",
	}),
	col.accessor("expiry_date", {
		header: "Hạn sử dụng",
		meta: { className: "whitespace-nowrap tabular-nums" },
		cell: ({ getValue }) => formatPartialDate(getValue()),
	}),
	col.accessor("qty", {
		header: "Số lượng",
		meta: numberCell,
		cell: ({ getValue }) => formatNumber(getValue()),
	}),
	col.display({
		id: "passed",
		header: "Đạt",
		meta: center,
		cell: ({ row: { original: r } }) =>
			r.qc_result === "PASSED" && (
				<CheckIcon
					aria-label="Đạt"
					className="inline size-4 text-emerald-700 dark:text-emerald-400"
				/>
			),
	}),
	col.display({
		id: "failed",
		header: "Không đạt",
		meta: center,
		cell: ({ row: { original: r } }) =>
			r.qc_result === "FAILED" && (
				<XIcon
					aria-label="Không đạt"
					className="inline size-4 text-destructive"
				/>
			),
	}),
	col.display({
		id: "issues",
		header: "Cần bổ sung",
		cell: ({ row: { original: r } }) => <RowFixLink row={r} />,
	}),
]);

function MaterialReceiptsPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const month = search.month ?? thisMonth();
	const report = useQuery(materialReceiptReportQueryOptions(month));
	const signers = useQuery(reportSignersQueryOptions);
	const signersDialog = useDialogState<never>();

	const rows = report.data?.rows;
	const summary = useMemo(() => summarizeIssues(rows ?? []), [rows]);
	const onlyIncomplete = !!search.incomplete && summary.rowCount > 0;
	const shown = useMemo(
		() =>
			onlyIncomplete ? rows?.filter((r) => rowIssues(r).length > 0) : rows,
		[rows, onlyIncomplete],
	);

	const setSearch = (patch: Partial<Search>) =>
		navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true });
	const settled = report.isSuccess && !report.isPlaceholderData;
	const noRows = settled && rows?.length === 0;
	const exportProps = {
		disabled: !settled || noRows,
		title: noRows
			? `Tháng ${formatPeriod(month)} không có nguyên liệu nhập kho`
			: undefined,
	};

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Bảng kiểm nhập nguyên liệu"
				description="Nguyên liệu và dung môi đã ghi sổ nhập kho trong tháng, không gồm bao bì. Đạt / Không đạt là kết quả QC lần đầu của lô."
				actions={
					<>
						<Button
							variant="outline"
							disabled={!signers.data}
							onClick={signersDialog.openCreate}
						>
							<PenLineIcon />
							Người ký
						</Button>
						<ExportButton
							{...exportProps}
							fallbackName={`bang-kiem-nhap-nguyen-lieu_${month}.xlsx`}
							fetchFile={() =>
								globalServices.materialReceiptReport.exportExcel(month)
							}
						/>
						<ExportButton
							{...exportProps}
							variant="default"
							icon={FileTextIcon}
							label="Xuất Word"
							errorMessage="Không tạo được file Word"
							fallbackName={`bang-kiem-nhap-nguyen-lieu_${month}.docx`}
							fetchFile={() =>
								globalServices.materialReceiptReport.exportWord(month)
							}
						/>
					</>
				}
			/>

			<div className="flex flex-wrap items-center gap-3">
				<MonthPicker
					aria-label="Tháng báo cáo"
					className="w-full sm:w-44"
					value={month}
					max={thisMonth()}
					onChange={(next) => setSearch({ month: next, incomplete: undefined })}
				/>
				{settled && rows && (
					<span className="text-sm text-muted-foreground">
						{formatNumber(rows.length)} dòng nhập
					</span>
				)}
			</div>

			{settled && summary.rowCount > 0 && (
				<WarningBox className="flex flex-wrap items-center justify-between gap-3">
					<div className="min-w-0 space-y-1">
						<p className="font-medium">
							{formatNumber(summary.rowCount)} dòng còn thiếu thông tin
						</p>
						<p>
							{summary.items
								.map((i) => `${rowIssueLabels[i.issue]}: ${i.count}`)
								.join(" · ")}
							. Vẫn xuất file được: chưa có tên trên COA thì in tên hàng, các ô
							khác để trống.
						</p>
					</div>
					<Button
						variant="outline"
						size="sm"
						onClick={() =>
							setSearch({ incomplete: onlyIncomplete ? undefined : true })
						}
					>
						{onlyIncomplete ? "Xem tất cả" : "Chỉ xem dòng thiếu"}
					</Button>
				</WarningBox>
			)}

			<DataTable
				mobileCards
				columns={columns}
				data={shown}
				getRowId={(r) => String(r.line_no)}
				isLoading={report.isPending}
				isFetching={report.isPlaceholderData}
				error={report.error}
				onRetry={() => report.refetch()}
				rowLink={(r) => ({
					to: "/goods-receipts/$grId",
					params: { grId: r.receipt.id },
				})}
				rowActions={(r) => [
					!!r.vendor_lot_code && copyAction("số lô", r.vendor_lot_code),
				]}
				emptyMessage={`Tháng ${formatPeriod(month)} không có nguyên liệu nào được nhập kho`}
			/>

			{signers.isError && !signers.data && (
				<LoadError
					error={signers.error}
					fallback="Không tải được danh sách người ký"
					onRetry={() => signers.refetch()}
				/>
			)}
			{signers.data && (
				<SignersDialog
					key={`${signersDialog.key}-${signers.data.updated_at}`}
					open={signersDialog.open}
					onOpenChange={signersDialog.onOpenChange}
					data={signers.data}
				/>
			)}
		</div>
	);
}
