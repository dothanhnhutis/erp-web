import type { InvoicePaymentStatus } from "#/api/vendor-invoice-api";
import type { PaymentMethod, PaymentStatus } from "#/api/vendor-payment-api";
import type { SelectOption } from "#/components/common/form-fields";
import type { StatusMap } from "#/components/common/status-badge";

export const PAYMENT_STATUSES = [
	"DRAFT",
	"PENDING_APPROVAL",
	"POSTED",
	"CANCELLED",
] as const satisfies readonly PaymentStatus[];

export const paymentStatusMap: StatusMap<PaymentStatus> = {
	DRAFT: { label: "Nháp", tone: "neutral" },
	PENDING_APPROVAL: { label: "Chờ duyệt", tone: "warning" },
	POSTED: { label: "Đã chi", tone: "success" },
	CANCELLED: { label: "Đã huỷ", tone: "danger" },
};

export const paymentStatusOptions = PAYMENT_STATUSES.map((value) => ({
	value,
	label: paymentStatusMap[value].label,
}));

export const PAYMENT_METHODS = [
	"BANK_TRANSFER",
	"CASH",
] as const satisfies readonly PaymentMethod[];

export const paymentMethodLabels: Record<PaymentMethod, string> = {
	BANK_TRANSFER: "Chuyển khoản",
	CASH: "Tiền mặt",
};

export const paymentMethodOptions: SelectOption<PaymentMethod>[] =
	PAYMENT_METHODS.map((value) => ({
		value,
		label: paymentMethodLabels[value],
	}));

export const INVOICE_PAYMENT_STATUSES = [
	"UNPAID",
	"PARTIAL",
	"PAID",
] as const satisfies readonly InvoicePaymentStatus[];

export const invoicePaymentStatusMap: StatusMap<InvoicePaymentStatus> = {
	UNPAID: { label: "Chưa trả", tone: "warning" },
	PARTIAL: { label: "Trả một phần", tone: "info" },
	PAID: { label: "Đã trả đủ", tone: "success" },
};

export const invoicePaymentStatusOptions = INVOICE_PAYMENT_STATUSES.map(
	(value) => ({ value, label: invoicePaymentStatusMap[value].label }),
);

export const AMOUNT_LIMIT = { scale: 2, intDigits: 13 };
export const MAX_OPEN_INVOICES = 100;
