import type { DeliveryStatus } from "#/api/stock-issue-api";
import type { StatusMap } from "#/components/common/status-badge";

export const DELIVERY_STATUSES = ["PENDING", "RECEIVED", "PROBLEM"] as const;

export const deliveryStatusMap: StatusMap<DeliveryStatus> = {
	PENDING: { label: "Chờ khách xác nhận", tone: "neutral" },
	RECEIVED: { label: "Khách đã nhận đủ", tone: "success" },
	PROBLEM: { label: "Khách báo có vấn đề", tone: "danger" },
};

export const deliveryStatusOptions = DELIVERY_STATUSES.map((value) => ({
	value,
	label: deliveryStatusMap[value].label,
}));
