import type { VendorInvoiceDetail } from "#/api/vendor-invoice-api";
import {
	AuditTimelineCard,
	auditEvent,
	documentEvents,
} from "#/components/common/audit-timeline";

export function ViAuditCard({ invoice }: { invoice: VendorInvoiceDetail }) {
	return (
		<AuditTimelineCard
			updatedAt={invoice.updated_at}
			events={[
				auditEvent("Lập hoá đơn", invoice.created_by, invoice.created_at),
				...documentEvents(invoice.events, {
					SUBMIT: "Gửi ghi sổ",
					REJECT: "Trả lại",
					APPROVE: "Duyệt",
					POST: "Ghi sổ",
					CANCEL: "Huỷ hoá đơn",
				}),
			]}
		/>
	);
}
