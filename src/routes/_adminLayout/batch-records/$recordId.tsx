import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeader } from "#/components/common/page-header";
import { StatusBadge } from "#/components/common/status-badge";
import { requirePermission } from "#/features/auth/guards";
import { usePermission } from "#/features/auth/permissions";
import { DeviationsCard } from "#/features/quality/cases/case-cards";
import { BatchRecordActions } from "#/features/quality/components/batch-record-actions";
import {
	BatchMaterialsCard,
	BatchNotesCard,
	BatchOrderCard,
} from "#/features/quality/components/batch-record-view";
import { BatchStepsCard } from "#/features/quality/components/batch-steps-card";
import { QualityAuditCard } from "#/features/quality/components/quality-audit-card";
import { QualityFilesCard } from "#/features/quality/components/quality-files-card";
import { batchRecordStatusMap } from "#/features/quality/constants";
import { batchRecordDetailQueryOptions } from "#/features/quality/queries";

export const Route = createFileRoute("/_adminLayout/batch-records/$recordId")({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "PRODUCTION_ORDER_VIEW"),
	loader: ({ context, params }) =>
		context.queryClient.ensureQueryData(
			batchRecordDetailQueryOptions(params.recordId),
		),
	component: BatchRecordPage,
});

function BatchRecordPage() {
	const { recordId } = Route.useParams();
	const { data: record } = useSuspenseQuery(
		batchRecordDetailQueryOptions(recordId),
	);
	const canWrite = usePermission("PRODUCTION_ORDER_UPDATE");
	const canQc = usePermission("LOT_QC");
	const [dirty, setDirty] = useState(false);
	const draft = record.status === "DRAFT";

	return (
		<div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6">
			<PageHeader
				crumb={record.record_number}
				back={{ to: "/batch-records", label: "Hồ sơ lô sản xuất" }}
				title={
					<span className="flex flex-wrap items-center gap-3">
						<span className="font-mono">{record.record_number}</span>
						<StatusBadge status={record.status} map={batchRecordStatusMap} />
					</span>
				}
				description={`${record.item.code} — ${record.item.name}`}
				actions={<BatchRecordActions record={record} dirty={dirty} />}
			/>
			<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
				<div className="min-w-0 space-y-6">
					<BatchOrderCard record={record} />
					<BatchStepsCard record={record} />
					<BatchMaterialsCard record={record} />
					<BatchNotesCard
						key={record.id}
						record={record}
						editable={canWrite && draft}
						onDirtyChange={setDirty}
					/>
				</div>
				<div className="space-y-6">
					<DeviationsCard order_id={record.order.id} />
					<QualityAuditCard doc={record} returned={draft} />
					<QualityFilesCard
						doc="BATCH_RECORD"
						id={record.id}
						canAttach={canWrite || canQc}
						description="Phiếu cân, ảnh vệ sinh, bản in nhiệt độ... Đính kèm rồi thì giữ lại, không xoá được."
					/>
				</div>
			</div>
		</div>
	);
}
