import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { InfoCard } from "#/components/common/info-list";
import { PageHeader } from "#/components/common/page-header";
import { StatusBadge } from "#/components/common/status-badge";
import { requirePermission } from "#/features/auth/guards";
import { usePermission } from "#/features/auth/permissions";
import { QualityAuditCard } from "#/features/quality/components/quality-audit-card";
import { QualityFilesCard } from "#/features/quality/components/quality-files-card";
import { ReportActions } from "#/features/quality/components/report-actions";
import { ReportEditor } from "#/features/quality/components/report-editor";
import { ReportView } from "#/features/quality/components/report-view";
import { reportStatusMap, testResultMap } from "#/features/quality/constants";
import { reportDetailQueryOptions } from "#/features/quality/queries";
import { lotStatusMap } from "#/features/stock-docs/constants";

export const Route = createFileRoute("/_adminLayout/test-reports/$reportId")({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_VIEW"),
	loader: ({ context, params }) =>
		context.queryClient.ensureQueryData(
			reportDetailQueryOptions(params.reportId),
		),
	component: TestReportPage,
});

function TestReportPage() {
	const { reportId } = Route.useParams();
	const { data: report } = useSuspenseQuery(reportDetailQueryOptions(reportId));
	const canQc = usePermission("LOT_QC");
	const canViewItem = usePermission("ITEM_VIEW");
	const [dirty, setDirty] = useState(false);
	const editable = canQc && report.status === "DRAFT";
	const spec = `${report.item.code} v${report.spec_version}`;

	return (
		<div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6">
			<PageHeader
				crumb={report.report_number}
				back={{ to: "/test-reports", label: "Phiếu kiểm nghiệm" }}
				title={
					<span className="flex flex-wrap items-center gap-3">
						<span className="font-mono">{report.report_number}</span>
						<StatusBadge status={report.status} map={reportStatusMap} />
						{report.result && (
							<StatusBadge status={report.result} map={testResultMap} />
						)}
					</span>
				}
				description={`${report.item.code} — ${report.item.name}`}
				actions={<ReportActions report={report} dirty={dirty} />}
			/>
			<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
				<div className="min-w-0 space-y-6">
					<InfoCard
						title="Lô được kiểm"
						items={[
							{
								label: "Lô",
								value: (
									<span className="flex flex-wrap items-center gap-2">
										<Link
											to="/lots/$lotId"
											params={{ lotId: report.lot.id }}
											className="font-mono hover:underline"
										>
											{report.lot.lot_code}
										</Link>
										<StatusBadge
											status={report.lot.status}
											map={lotStatusMap}
										/>
									</span>
								),
							},
							{
								label: "Theo tiêu chuẩn",
								value: canViewItem ? (
									<Link
										to="/item-specs/$specId"
										params={{ specId: report.spec_id }}
										className="font-mono hover:underline"
									>
										{spec}
									</Link>
								) : (
									spec
								),
							},
						]}
					/>
					{editable ? (
						<ReportEditor
							key={report.id}
							report={report}
							onDirtyChange={setDirty}
						/>
					) : (
						<ReportView report={report} />
					)}
				</div>
				<div className="space-y-6">
					<QualityAuditCard
						doc={report}
						returned={report.status === "DRAFT"}
						created="Lập phiếu"
						actions={{ CANCEL: "Huỷ phiếu" }}
					/>
					<QualityFilesCard
						doc="LOT_TEST_REPORT"
						id={report.id}
						canAttach={canQc}
						description="Phiếu kết quả gốc, ảnh mẫu... Đính kèm rồi thì giữ lại, không xoá được."
					/>
				</div>
			</div>
		</div>
	);
}
