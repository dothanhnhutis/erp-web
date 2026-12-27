import type { DocumentAction, DocumentEvent, UserRef } from "#/api/types";
import {
	AuditTimelineCard,
	auditEvent,
	documentEvents,
	lastRejectReason,
} from "#/components/common/audit-timeline";

const labels: Partial<Record<DocumentAction, string>> = {
	SUBMIT: "Gửi duyệt",
	REJECT: "Trả lại",
	APPROVE: "Duyệt",
	OBSOLETE: "Ngưng dùng",
	CANCEL: "Huỷ",
	CLOSE: "Đóng",
	REOPEN: "Mở lại",
	CONFIRM: "Xác nhận",
};

export function QualityAuditCard({
	doc,
	returned,
	created = "Lập hồ sơ",
	actions,
}: {
	doc: {
		created_by: UserRef;
		created_at: string;
		updated_at: string;
		events: DocumentEvent[];
	};
	returned: boolean;
	created?: string;
	actions?: Partial<Record<DocumentAction, string>>;
}) {
	const reason = returned ? lastRejectReason(doc.events) : null;
	return (
		<AuditTimelineCard
			updatedAt={doc.updated_at}
			events={[
				auditEvent(created, doc.created_by, doc.created_at),
				...documentEvents(doc.events, { ...labels, ...actions }),
			]}
		>
			{reason && (
				<div className="rounded-xl bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
					<div className="font-medium">Lý do trả lại gần nhất</div>
					<div className="whitespace-pre-line">{reason}</div>
				</div>
			)}
		</AuditTimelineCard>
	);
}
