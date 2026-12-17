import type { SoStatus } from "#/api/sales-order-api";
import type { StatusMap } from "#/components/common/status-badge";

export const SO_STATUSES = [
	"DRAFT",
	"CONFIRMED",
	"PARTIALLY_DELIVERED",
	"DELIVERED",
	"CLOSED",
	"CANCELLED",
] as const satisfies readonly SoStatus[];

export const soStatusMap: StatusMap<SoStatus> = {
	DRAFT: { label: "Nháp", tone: "neutral" },
	CONFIRMED: { label: "Đã xác nhận", tone: "info" },
	PARTIALLY_DELIVERED: { label: "Giao một phần", tone: "warning" },
	DELIVERED: { label: "Đã giao đủ", tone: "success" },
	CLOSED: { label: "Đã đóng", tone: "neutral" },
	CANCELLED: { label: "Đã huỷ", tone: "danger" },
};

export const soStatusOptions = SO_STATUSES.map((value) => ({
	value,
	label: soStatusMap[value].label,
}));

export function isOpenSo(status: SoStatus) {
	return status === "CONFIRMED" || status === "PARTIALLY_DELIVERED";
}
