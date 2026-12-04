import type { PeriodStatus } from "#/api/inventory-period-api";
import type { StatusMap } from "#/components/common/status-badge";

export const periodStatusMap: StatusMap<PeriodStatus> = {
	OPEN: { label: "Đang mở", tone: "info" },
	CLOSED: { label: "Đã khoá sổ", tone: "success" },
};

/** `YYYY-MM` hợp lệ (tháng 01–12) */
export const PERIOD_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

/** `2026-03` → `03/2026` */
export const formatPeriod = (period: string) =>
	`${period.slice(5, 7)}/${period.slice(0, 4)}`;
