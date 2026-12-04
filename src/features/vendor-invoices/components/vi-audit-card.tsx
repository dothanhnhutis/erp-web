import type { VendorInvoice } from "#/api/vendor-invoice-api";
import {
	AuditTimelineCard,
	auditEvent,
} from "#/components/common/audit-timeline";

/** Ai lập / gửi / trả lại / duyệt / ghi sổ / huỷ hoá đơn, lúc nào (kèm lý do) */
export function ViAuditCard({ invoice }: { invoice: VendorInvoice }) {
	return (
		<AuditTimelineCard
			sorted
			updatedAt={invoice.updated_at}
			events={[
				auditEvent("Lập hoá đơn", invoice.created_by, invoice.created_at),
				auditEvent("Gửi ghi sổ", invoice.submitted_by, invoice.submitted_at),
				auditEvent(
					"Trả lại",
					invoice.rejected_by,
					invoice.rejected_at,
					invoice.reject_reason,
				),
				auditEvent("Duyệt", invoice.approved_by, invoice.approved_at),
				auditEvent("Ghi sổ", invoice.posted_by, invoice.posted_at),
				auditEvent(
					"Huỷ hoá đơn",
					invoice.cancelled_by,
					invoice.cancelled_at,
					invoice.cancel_reason,
				),
			]}
		/>
	);
}
