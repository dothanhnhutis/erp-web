import { useSuspenseQuery } from "@tanstack/react-query";
import { XCircleIcon } from "lucide-react";
import { type ReactNode, useState } from "react";
import type { CaseDetail } from "#/api/case-api";
import { PageHeader } from "#/components/common/page-header";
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
import { CaseSheet, CaseStatusBadge, CaseView } from "./case-view";
import type { CaseValues } from "./fields";
import { type CaseKind, missingIn } from "./kinds";
import { caseDetailQueryOptions, useCaseMutations } from "./queries";

export function CasePage({
	kind,
	id,
	actions,
	aside,
}: {
	kind: CaseKind;
	id: string;
	actions?: ReactNode;
	aside?: ReactNode;
}) {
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
						<CaseStatusBadge kind={kind} doc={doc} />
					</span>
				}
				description={doc.title}
				actions={
					<>
						{actions}
						<CaseActions kind={kind} doc={doc} dirty={dirty} />
					</>
				}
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
						created={`Lập ${kind.paper}`}
						actions={{
							APPROVE: kind.approveLabel,
							CANCEL: `Huỷ ${kind.paper}`,
						}}
					/>
					<QualityFilesCard
						doc={kind.doc}
						id={doc.id}
						canAttach={canWrite && (draft || !kind.filesInDraftOnly)}
						description={kind.filesHint}
						refreshes={kind.keys.detail(doc.id)}
					/>
					{aside}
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
	const missing = missingIn(kind, doc);
	return (
		<>
			<PrintSheetButton>
				<CaseSheet kind={kind} doc={doc} />
			</PrintSheetButton>
			{canApprove && doc.status === "DRAFT" && (
				<ReasonAction
					icon={XCircleIcon}
					label={`Huỷ ${kind.paper}`}
					title={`Huỷ ${kind.noun} ${doc.doc_number}?`}
					description="Dùng khi ghi nhầm hoặc ghi trùng. Bản đã huỷ vẫn được giữ lại."
					success={`Đã huỷ ${kind.paper}`}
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
				description={kind.newHint}
			/>
			<NewCaseForm kind={kind} initial={initial} />
		</div>
	);
}
