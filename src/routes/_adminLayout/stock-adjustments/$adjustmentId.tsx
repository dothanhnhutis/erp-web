import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback } from "react";
import * as z from "zod";
import { PageHeader } from "#/components/common/page-header";
import { StatusBadge } from "#/components/common/status-badge";
import { requirePermission } from "#/features/auth/guards";
import { AdjustmentHeaderForm } from "#/features/stock-adjustments/components/adjustment-header-form";
import { AdjustmentLinesCard } from "#/features/stock-adjustments/components/adjustment-lines-card";
import { useAdjustmentMutations } from "#/features/stock-adjustments/hooks";
import { adjustmentDetailQueryOptions } from "#/features/stock-adjustments/queries";
import { StockDocActions } from "#/features/stock-docs/components/doc-actions";
import { DocAuditCard } from "#/features/stock-docs/components/doc-audit-card";
import {
	adjustmentReasonLabels,
	stockDocStatusMap,
} from "#/features/stock-docs/constants";
import { formatDateTime } from "#/lib/format";
import { idSearchSchema } from "#/lib/list-search";

export const Route = createFileRoute(
	"/_adminLayout/stock-adjustments/$adjustmentId",
)({
	// `?add_lot=`: mở sẵn dialog thêm dòng cho lô (sau khi tạo phiếu từ chi tiết lô)
	validateSearch: z.object({ add_lot: idSearchSchema }),
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_ADJUSTMENT_VIEW"),
	loader: ({ context, params }) =>
		context.queryClient.ensureQueryData(
			adjustmentDetailQueryOptions(params.adjustmentId),
		),
	component: StockAdjustmentDetailPage,
});

function StockAdjustmentDetailPage() {
	const { adjustmentId } = Route.useParams();
	const { add_lot } = Route.useSearch();
	const navigate = useNavigate();
	const routeNavigate = Route.useNavigate();
	const { data: adjustment } = useSuspenseQuery(
		adjustmentDetailQueryOptions(adjustmentId),
	);
	const { post, cancel, remove } = useAdjustmentMutations(adjustment.id);
	const clearAddLot = useCallback(
		() => routeNavigate({ search: {}, replace: true }),
		[routeNavigate],
	);

	return (
		<div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6">
			<PageHeader
				crumb={adjustment.adjustment_number}
				back={{ to: "/stock-adjustments", label: "Điều chỉnh tồn" }}
				title={
					<span className="flex flex-wrap items-center gap-3">
						<span className="font-mono">{adjustment.adjustment_number}</span>
						<StatusBadge status={adjustment.status} map={stockDocStatusMap} />
					</span>
				}
				description={`${adjustmentReasonLabels[adjustment.reason_code]} · ${formatDateTime(adjustment.adjusted_at)} · ${adjustment.line_count} dòng`}
				actions={
					<StockDocActions
						docLabel="phiếu điều chỉnh tồn"
						number={adjustment.adjustment_number}
						status={adjustment.status}
						postPermission="STOCK_ADJUSTMENT_POST"
						deletePermission="STOCK_ADJUSTMENT_DELETE"
						postBlockedReason={
							adjustment.lines.length === 0
								? "Phiếu chưa có dòng nào"
								: undefined
						}
						postDescription={`Ghi ${adjustment.lines.length} dòng tăng / giảm vào tồn kho. Dòng giảm phải còn đủ tồn tại vị trí.`}
						cancelDescription="Huỷ phiếu sẽ đảo lại các dòng tăng / giảm. Không huỷ được nếu phần hàng đã tăng thêm đã bị xuất / chuyển bớt."
						onPost={() => post.mutateAsync()}
						onCancel={(reason) => cancel.mutateAsync(reason)}
						onDelete={() => remove.mutateAsync()}
						onDeleted={() =>
							navigate({ to: "/stock-adjustments", replace: true })
						}
					/>
				}
			/>

			<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
				<div className="min-w-0 space-y-6">
					<AdjustmentLinesCard
						adjustment={adjustment}
						addLotId={add_lot}
						onAddLotConsumed={clearAddLot}
					/>
					{/* key: nạp lại form khi phiếu đổi (lưu, ghi sổ, huỷ) */}
					<AdjustmentHeaderForm
						key={adjustment.updated_at}
						adjustment={adjustment}
					/>
				</div>
				<div className="space-y-6">
					<DocAuditCard doc={adjustment} createdBy={adjustment.created_by} />
				</div>
			</div>
		</div>
	);
}
