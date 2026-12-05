import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { PageHeader } from "#/components/common/page-header";
import { StatusBadge } from "#/components/common/status-badge";
import { requirePermission } from "#/features/auth/guards";
import { StockDocActions } from "#/features/stock-docs/components/doc-actions";
import { DocAuditCard } from "#/features/stock-docs/components/doc-audit-card";
import { stockDocStatusMap } from "#/features/stock-docs/constants";
import { OpeningHeaderForm } from "#/features/stock-openings/components/opening-header-form";
import { OpeningLinesCard } from "#/features/stock-openings/components/opening-lines-card";
import { useOpeningMutations } from "#/features/stock-openings/hooks";
import { openingDetailQueryOptions } from "#/features/stock-openings/queries";
import { formatDate, formatMoney } from "#/lib/format";

export const Route = createFileRoute("/_adminLayout/stock-openings/$openingId")(
	{
		beforeLoad: ({ context, location }) =>
			requirePermission(context.queryClient, location, "STOCK_OPENING_VIEW"),
		loader: ({ context, params }) =>
			context.queryClient.ensureQueryData(
				openingDetailQueryOptions(params.openingId),
			),
		component: StockOpeningDetailPage,
	},
);

function StockOpeningDetailPage() {
	const { openingId } = Route.useParams();
	const navigate = useNavigate();
	const { data: opening } = useSuspenseQuery(
		openingDetailQueryOptions(openingId),
	);
	const { post, cancel, remove } = useOpeningMutations(opening.id);

	return (
		<div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6">
			<PageHeader
				crumb={opening.opening_number}
				back={{ to: "/stock-openings", label: "Tồn đầu kỳ" }}
				title={
					<span className="flex flex-wrap items-center gap-3">
						<span className="font-mono">{opening.opening_number}</span>
						<StatusBadge status={opening.status} map={stockDocStatusMap} />
					</span>
				}
				description={`Ngày chốt tồn ${formatDate(opening.opening_date)} · ${opening.line_count} dòng · ${formatMoney(opening.total_value_vnd, "VND")}`}
				actions={
					<StockDocActions
						docLabel="phiếu tồn đầu kỳ"
						number={opening.opening_number}
						status={opening.status}
						postPermission="STOCK_OPENING_POST"
						deletePermission="STOCK_OPENING_DELETE"
						postBlockedReason={
							opening.lines.length === 0 ? "Phiếu chưa có dòng nào" : undefined
						}
						postDescription={`Tạo lô và ghi nhận ${opening.lines.length} dòng tồn vào kho (tổng ${formatMoney(opening.total_value_vnd, "VND")}). Dòng không ghi mã lô sẽ được hệ thống cấp mã.`}
						onPost={() => post.mutateAsync()}
						onCancel={(reason) => cancel.mutateAsync(reason)}
						onDelete={() => remove.mutateAsync()}
						onDeleted={() => navigate({ to: "/stock-openings", replace: true })}
					/>
				}
			/>

			<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
				<div className="min-w-0 space-y-6">
					<OpeningLinesCard opening={opening} />
					{/* key: nạp lại form khi phiếu đổi (lưu, ghi sổ, huỷ) */}
					<OpeningHeaderForm key={opening.updated_at} opening={opening} />
				</div>
				<div className="space-y-6">
					<DocAuditCard doc={opening} createdBy={opening.created_by} />
				</div>
			</div>
		</div>
	);
}
