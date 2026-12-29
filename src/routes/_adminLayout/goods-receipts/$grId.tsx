import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import globalServices from "#/api/global";
import { AttachmentCard } from "#/components/common/attachment-card";
import { PartySummary } from "#/components/common/code-name";
import { PageHeader } from "#/components/common/page-header";
import { StatusBadge } from "#/components/common/status-badge";
import { Card, CardContent, CardHeader, CardTitle } from "#/components/ui/card";
import { requirePermission } from "#/features/auth/guards";
import { usePermission } from "#/features/auth/permissions";
import { GrHeaderForm } from "#/features/goods-receipts/components/gr-header-form";
import { GrLinesCard } from "#/features/goods-receipts/components/gr-lines-card";
import {
	grSourceLabels,
	INVOICE_FILE_MAX_BYTES,
	INVOICE_FILE_TYPES,
} from "#/features/goods-receipts/constants";
import { useGrMutations } from "#/features/goods-receipts/hooks";
import { grDetailQueryOptions } from "#/features/goods-receipts/queries";
import { PrintGrPackagesButton } from "#/features/labels/components/print-buttons";
import { useOperationMode } from "#/features/operation-mode/queries";
import { StockDocActions } from "#/features/stock-docs/components/doc-actions";
import { DocAuditCard } from "#/features/stock-docs/components/doc-audit-card";
import { stockDocStatusMap } from "#/features/stock-docs/constants";
import { GrInvoicesCard } from "#/features/vendor-invoices/components/gr-invoices-card";
import { formatDateTime, formatMoney } from "#/lib/format";

export const Route = createFileRoute("/_adminLayout/goods-receipts/$grId")({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "GOODS_RECEIPT_VIEW"),
	loader: ({ context, params }) =>
		context.queryClient.ensureQueryData(grDetailQueryOptions(params.grId)),
	component: GoodsReceiptDetailPage,
});

function GoodsReceiptDetailPage() {
	const { grId } = Route.useParams();
	const navigate = useNavigate();
	const { data: gr } = useSuspenseQuery(grDetailQueryOptions(grId));
	const canEdit = usePermission("GOODS_RECEIPT_UPDATE");
	const canViewPo = usePermission("PURCHASE_ORDER_VIEW");
	const { post, cancel, remove, uploadInvoiceFile, removeInvoiceFile } =
		useGrMutations(gr.id);

	const { isBasic } = useOperationMode();
	const missingInvoice =
		gr.source_type === "DIRECT" && (!gr.invoice_no || !gr.invoice_date);
	const postBlockedReason =
		gr.lines.length === 0
			? "Phiếu chưa có dòng nào"
			: missingInvoice
				? "Phiếu mua trực tiếp cần số và ngày hoá đơn trước khi ghi sổ"
				: undefined;
	const pos = [
		...new Map(
			gr.lines
				.filter((l) => l.po_line)
				.map((l) => [l.po_line?.po_id, l.po_line?.po_number] as const),
		),
	];
	const lotCount = gr.lines.filter((l) => l.lot).length;
	const qcCount = gr.lines.filter((l) => l.lot?.status === "QUARANTINE").length;

	return (
		<div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6">
			<PageHeader
				crumb={gr.gr_number}
				back={{ to: "/goods-receipts", label: "Nhập kho" }}
				title={
					<span className="flex flex-wrap items-center gap-3">
						<span className="font-mono">{gr.gr_number}</span>
						<StatusBadge status={gr.status} map={stockDocStatusMap} />
					</span>
				}
				description={
					<PartySummary
						name={gr.vendor?.name ?? gr.seller_name ?? "Mua lẻ"}
						code={gr.vendor?.code}
					>
						{grSourceLabels[gr.source_type]} · Nhận{" "}
						{formatDateTime(gr.received_at)} ·{" "}
						<span className="font-medium text-foreground">
							{formatMoney(gr.total_amount_vnd, "VND")}
						</span>
					</PartySummary>
				}
				actions={
					<StockDocActions
						docLabel="phiếu nhập kho"
						number={gr.gr_number}
						status={gr.status}
						postPermission="GOODS_RECEIPT_POST"
						deletePermission="GOODS_RECEIPT_DELETE"
						postBlockedReason={postBlockedReason}
						postDescription={`Ghi sổ ${gr.lines.length} dòng: mỗi dòng tạo một lô (${isBasic ? "khớp thì dùng được ngay, không khớp thì bị giữ lại" : "hàng cần QC ở trạng thái chờ QC"}), tăng tồn kho và cập nhật số đã nhận của phiếu mua hàng.`}
						cancelDescription="Huỷ phiếu đảo tồn kho, trừ lại số đã nhận của PO và huỷ các thùng. Không huỷ được nếu hàng đã xuất / chuyển bớt hoặc phiếu đã được lập hoá đơn NCC."
						onPost={() => post.mutateAsync()}
						onCancel={(reason) => cancel.mutateAsync(reason)}
						onDelete={() => remove.mutateAsync()}
						onDeleted={() => navigate({ to: "/goods-receipts", replace: true })}
					/>
				}
			/>

			{gr.status === "POSTED" && qcCount > 0 && (
				<div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
					{isBasic
						? `${qcCount}/${lotCount} lô đang bị giữ lại, chưa dùng được. Người có quyền duyệt lô ở trang `
						: `${qcCount}/${lotCount} lô đang chờ QC. Bộ phận QC duyệt lô ở trang `}
					<Link
						to="/lots"
						search={{ preset: "qc" }}
						className="font-medium underline"
					>
						Lô hàng → Chờ QC
					</Link>
					.
				</div>
			)}

			<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
				<div className="min-w-0 space-y-6">
					<GrLinesCard
						gr={gr}
						actions={
							gr.status === "POSTED" && <PrintGrPackagesButton gr={gr} />
						}
					/>
					<GrHeaderForm key={gr.updated_at} gr={gr} />
				</div>
				<div className="space-y-6">
					<AttachmentCard
						title="File hoá đơn"
						description="Bản scan / ảnh hoá đơn (PDF, JPG, PNG, WebP, tối đa 20 MB)."
						file={gr.invoice_file}
						accept={INVOICE_FILE_TYPES}
						acceptLabel="PDF, JPG, PNG, WebP"
						maxBytes={INVOICE_FILE_MAX_BYTES}
						canEdit={canEdit}
						disabledReason={
							gr.status === "CANCELLED" ? "Phiếu đã huỷ" : undefined
						}
						onUpload={(file) => uploadInvoiceFile.mutateAsync(file)}
						onDownload={() =>
							globalServices.goodsReceipt.downloadInvoiceFile(gr.id)
						}
						onRemove={() => removeInvoiceFile.mutateAsync()}
						removeTitle="Gỡ file hoá đơn?"
					/>
					{pos.length > 0 && (
						<Card>
							<CardHeader>
								<CardTitle>Phiếu mua hàng</CardTitle>
							</CardHeader>
							<CardContent>
								<ul className="space-y-1.5 text-sm">
									{pos.map(([poId, poNumber]) => (
										<li key={poId} className="font-mono">
											{canViewPo && poId ? (
												<Link
													to="/purchase-orders/$poId"
													params={{ poId }}
													className="hover:underline"
												>
													{poNumber}
												</Link>
											) : (
												poNumber
											)}
										</li>
									))}
								</ul>
							</CardContent>
						</Card>
					)}
					<GrInvoicesCard gr={gr} />
					<DocAuditCard
						doc={gr}
						createdBy={gr.received_by}
						createdLabel="Lập phiếu nhận hàng"
					/>
				</div>
			</div>
		</div>
	);
}
