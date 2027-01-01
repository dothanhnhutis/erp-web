import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { PageHeader } from "#/components/common/page-header";
import { StatusBadge } from "#/components/common/status-badge";
import { requirePermission } from "#/features/auth/guards";
import { usePermission } from "#/features/auth/permissions";
import { useScanRows } from "#/features/scan/rows/use-scan-rows";
import { StockDocActions } from "#/features/stock-docs/components/doc-actions";
import { DocAuditCard } from "#/features/stock-docs/components/doc-audit-card";
import { stockDocStatusMap } from "#/features/stock-docs/constants";
import { TransferHeaderForm } from "#/features/stock-transfers/components/transfer-header-form";
import { TransferLinesCard } from "#/features/stock-transfers/components/transfer-lines-card";
import { useTransferMutations } from "#/features/stock-transfers/hooks";
import { transferDetailQueryOptions } from "#/features/stock-transfers/queries";
import type { TransferScanRow } from "#/features/stock-transfers/scan-rows";
import { formatDateTime } from "#/lib/format";

export const Route = createFileRoute(
	"/_adminLayout/stock-transfers/$transferId",
)({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_TRANSFER_VIEW"),
	loader: ({ context, params }) =>
		context.queryClient.ensureQueryData(
			transferDetailQueryOptions(params.transferId),
		),
	component: StockTransferDetailPage,
});

function StockTransferDetailPage() {
	const { transferId } = Route.useParams();
	const navigate = useNavigate();
	const { data: transfer } = useSuspenseQuery(
		transferDetailQueryOptions(transferId),
	);
	const { post, cancel, remove } = useTransferMutations(transfer.id);
	const scanRows = useScanRows<TransferScanRow>(
		"transfer",
		transfer.id,
		transfer.status === "DRAFT",
	);
	const canUpdate = usePermission("STOCK_TRANSFER_UPDATE");
	const scanPending = canUpdate ? scanRows.rows.length : 0;

	return (
		<div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6">
			<PageHeader
				crumb={transfer.transfer_number}
				back={{ to: "/stock-transfers", label: "Chuyển kho" }}
				title={
					<span className="flex flex-wrap items-center gap-3">
						<span className="font-mono">{transfer.transfer_number}</span>
						<StatusBadge status={transfer.status} map={stockDocStatusMap} />
					</span>
				}
				description={`Chuyển lúc ${formatDateTime(transfer.transferred_at)} · ${transfer.line_count} dòng${transfer.reason ? ` · ${transfer.reason}` : ""}`}
				actions={
					<StockDocActions
						docLabel="phiếu chuyển kho"
						number={transfer.transfer_number}
						status={transfer.status}
						postPermission="STOCK_TRANSFER_POST"
						deletePermission="STOCK_TRANSFER_DELETE"
						postBlockedReason={
							scanPending > 0
								? `Còn ${scanPending} dòng đã quét chưa lưu vào phiếu`
								: transfer.lines.length === 0
									? "Phiếu chưa có dòng nào"
									: undefined
						}
						postDescription={`Chuyển ${transfer.lines.length} dòng hàng sang vị trí đến. Vị trí đến được kiểm lại theo trạng thái QC hiện tại của lô; vị trí đi phải còn đủ tồn.`}
						cancelDescription="Huỷ phiếu sẽ chuyển hàng về lại vị trí đi. Không huỷ được nếu hàng ở vị trí đến đã bị xuất / chuyển bớt."
						onPost={() => post.mutateAsync()}
						onCancel={(reason) => cancel.mutateAsync(reason)}
						onDelete={() => remove.mutateAsync()}
						onDeleted={() =>
							navigate({ to: "/stock-transfers", replace: true })
						}
					/>
				}
			/>

			<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
				<div className="min-w-0 space-y-6">
					<TransferLinesCard transfer={transfer} scanRows={scanRows} />
					<TransferHeaderForm key={transfer.updated_at} transfer={transfer} />
				</div>
				<div className="space-y-6">
					<DocAuditCard doc={transfer} createdBy={transfer.created_by} />
				</div>
			</div>
		</div>
	);
}
