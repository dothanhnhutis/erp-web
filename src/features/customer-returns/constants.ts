import type { ReturnDecision } from "#/api/customer-return-api";
import type { StatusMap } from "#/components/common/status-badge";

export const returnDecisionMap: StatusMap<ReturnDecision> = {
	PENDING: { label: "Chờ QC", tone: "warning" },
	ACCEPTED: { label: "Nhận lại", tone: "success" },
	REJECTED: { label: "Loại, huỷ hàng", tone: "danger" },
};
