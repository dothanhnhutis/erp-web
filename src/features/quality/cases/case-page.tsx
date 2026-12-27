import { useSuspenseQuery } from "@tanstack/react-query";
import { XCircleIcon } from "lucide-react";
import { useState } from "react";
import type { CaseDetail } from "#/api/case-api";
import { PageHeader } from "#/components/common/page-header";
import { StatusBadge } from "#/components/common/status-badge";
import { WarningBox } from "#/components/common/warning-box";
import { usePermission } from "#/features/auth/permissions";
import { QualityAuditCard } from "#/features/quality/components/quality-audit-card";
import { QualityFilesCard } from "#/features/quality/components/quality-files-card";
import { PrintSheetButton } from "#/features/quality/components/quality-sheet";
import {
	docStage,
	ReasonAction,
	ReviewActions,
} from "#/features/quality/components/review-actions";
import { CaseEditor, NewCaseForm } from "./case-editor";
import { CaseSheet, CaseView } from "./case-view";
import { type CaseValues, fieldsOf, missingFields } from "./fields";
import type { CaseKind } from "./kinds";
import { caseDetailQueryOptions, useCaseMutations } from "./queries";

export function CasePage({ kind, id }: { kind: CaseKind; id: string }) {
	const { data: doc } = useSuspenseQuery(caseDetailQueryOptions(kind, id));
	const canWrite = usePermission(kind.write);
	const [dirty, setDirty] = useState(false);
	const draft = doc.status === "DRAFT";
	const notice = kind.notice?.(doc);
	return (
		<div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6">
			<PageHeader
				crumb={doc.doc_number}
				back={{ to: kind.listTo, label: kind.title }}
				title={
					<span className="flex flex-wrap items-center gap-3">
						<span className="font-mono">{doc.doc_number}</span>
						<StatusBadge status={doc.status} map={kind.statusMap} />
					</span>
				}
				description={doc.title}
				actions={<CaseActions kind={kind} doc={doc} dirty={dirty} />}
			/>
			{notice && <WarningBox>{notice}</WarningBox>}
			<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
				<div className="min-w-0 space-y-6">
					{draft && canWrite ? (
						<CaseEditor
							key={doc.id}
							kind={kind}
							doc={doc}
							onDirtyChange={setDirty}
						/>
					) : (
						<CaseView kind={kind} doc={doc} />
					)}
				</div>
				<div className="space-y-6">
					<QualityAuditCard
						doc={doc}
						returned={draft}
						created="Lập phiếu"
						actions={{ APPROVE: "Duyệt đóng", CANCEL: "Huỷ phiếu" }}
					/>
					<QualityFilesCard
						doc={kind.doc}
						id={doc.id}
						canAttach={canWrite}
						description={kind.filesHint}
					/>
				</div>
			</div>
		</div>
	);
}

function CaseActions({
	kind,
	doc,
	dirty,
}: {
	kind: CaseKind;
	doc: CaseDetail;
	dirty: boolean;
}) {
	const canWrite = usePermission(kind.write);
	const canApprove = usePermission("LOT_QC");
	const { submit, approve, reject, cancel } = useCaseMutations(kind, doc.id);
	const missing = missingFields(fieldsOf(kind.sections), doc);
	return (
		<>
			<PrintSheetButton>
				<CaseSheet kind={kind} doc={doc} />
			</PrintSheetButton>
			{canApprove && doc.status === "DRAFT" && (
				<ReasonAction
					icon={XCircleIcon}
					label="Huỷ phiếu"
					title={`Huỷ ${kind.noun} ${doc.doc_number}?`}
					description="Dùng khi ghi nhầm hoặc ghi trùng. Phiếu huỷ vẫn được giữ lại."
					success="Đã huỷ phiếu"
					reasonLabel="Lý do huỷ"
					onConfirm={(reason) => cancel.mutateAsync(reason)}
				/>
			)}
			<ReviewActions
				doc={doc}
				label={`${kind.noun} ${doc.doc_number}`}
				stage={docStage(doc.status)}
				canWrite={canWrite}
				canApprove={canApprove}
				dirty={dirty}
				submitBlocked={
					missing.length > 0 ? `Còn thiếu: ${missing.join(", ")}` : undefined
				}
				approveNote={kind.approveNote(doc)}
				onSubmit={() => submit.mutateAsync()}
				onApprove={(revision) => approve.mutateAsync(revision)}
				onReject={(reason) => reject.mutateAsync(reason)}
			/>
		</>
	);
}

export function NewCasePage({
	kind,
	initial,
}: {
	kind: CaseKind;
	initial: CaseValues;
}) {
	return (
		<div className="mx-auto w-full max-w-5xl space-y-6 p-4 md:p-6">
			<PageHeader
				back={{ to: kind.listTo, label: kind.title }}
				title={kind.createLabel}
				description="Ghi sự việc trước, phần điều tra có thể bổ sung sau. Số phiếu do hệ thống cấp."
			/>
			<NewCaseForm kind={kind} initial={initial} />
		</div>
	);
}
