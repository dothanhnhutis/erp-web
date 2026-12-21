import type { ReceiptStatus } from "#/api/customer-receipt-api";
import type { StatusMap } from "#/components/common/status-badge";
import { PAYMENT_STATUSES } from "#/features/vendor-payments/constants";

export const RECEIPT_STATUSES = PAYMENT_STATUSES;

export const receiptStatusMap: StatusMap<ReceiptStatus> = {
	DRAFT: { label: "Nháp", tone: "neutral" },
	PENDING_APPROVAL: { label: "Chờ duyệt", tone: "warning" },
	POSTED: { label: "Đã thu", tone: "success" },
	CANCELLED: { label: "Đã huỷ", tone: "danger" },
};

export const receiptStatusOptions = RECEIPT_STATUSES.map((value) => ({
	value,
	label: receiptStatusMap[value].label,
}));
