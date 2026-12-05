import type { StockDocAudit, UserRef } from "#/api/stock-types";
import {
	type AuditEvent,
	AuditTimelineCard,
	auditEvent,
} from "#/components/common/audit-timeline";

/** Ai lập / ghi sổ / huỷ phiếu kho, lúc nào (kèm lý do huỷ) */
export function DocAuditCard({
	doc,
	createdBy,
	createdLabel = "Lập phiếu",
	extraEvents = [],
}: {
	doc: StockDocAudit;
	createdBy: UserRef;
	createdLabel?: string;
	/** Mốc riêng của loại phiếu, đặt sau "Lập phiếu" (vd bắt đầu đếm của kiểm kê) */
	extraEvents?: (AuditEvent | null)[];
}) {
	return (
		<AuditTimelineCard
			updatedAt={doc.updated_at}
			events={[
				auditEvent(createdLabel, createdBy, doc.created_at),
				...extraEvents,
				auditEvent("Ghi sổ", doc.posted_by, doc.posted_at, { tone: "success" }),
				auditEvent("Huỷ phiếu", doc.cancelled_by, doc.cancelled_at, {
					note: doc.cancel_reason,
					tone: "danger",
				}),
			]}
		/>
	);
}
