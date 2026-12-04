import type { ProductionOrderDetail } from "#/api/production-order-api";
import {
	AuditTimelineCard,
	auditEvent,
} from "#/components/common/audit-timeline";

/** Lập / phát / hoàn thành / huỷ lệnh */
export function OrderAuditCard({ order }: { order: ProductionOrderDetail }) {
	return (
		<AuditTimelineCard
			updatedAt={order.updated_at}
			events={[
				auditEvent("Lập lệnh", order.created_by, order.created_at),
				auditEvent("Phát lệnh", order.released_by, order.released_at),
				auditEvent("Hoàn thành", order.completed_by, order.completed_at),
				auditEvent(
					"Huỷ lệnh",
					order.cancelled_by,
					order.cancelled_at,
					order.cancel_reason,
				),
			]}
		/>
	);
}
