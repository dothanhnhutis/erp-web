import type {
	CustomerInvoiceKind,
	CustomerInvoiceLineType,
	CustomerInvoiceStatus,
} from "#/api/customer-invoice-api";
import type { InvoicePaymentStatus } from "#/api/vendor-invoice-api";
import type { StatusMap } from "#/components/common/status-badge";
import { INVOICE_PAYMENT_STATUSES } from "#/features/vendor-payments/constants";

export const CUSTOMER_INVOICE_KINDS = [
	"INVOICE",
	"CREDIT_NOTE",
	"OPENING",
] as const satisfies readonly CustomerInvoiceKind[];

export const kindLabels: Record<CustomerInvoiceKind, string> = {
	INVOICE: "Hoá đơn bán",
	CREDIT_NOTE: "Điều chỉnh giảm",
	OPENING: "Số dư đầu kỳ",
};

export const kindMap: StatusMap<CustomerInvoiceKind> = {
	INVOICE: { label: kindLabels.INVOICE, tone: "info" },
	CREDIT_NOTE: { label: kindLabels.CREDIT_NOTE, tone: "warning" },
	OPENING: { label: kindLabels.OPENING, tone: "neutral" },
};

export const kindOptions = CUSTOMER_INVOICE_KINDS.map((value) => ({
	value,
	label: kindLabels[value],
}));

export const CUSTOMER_INVOICE_STATUSES = [
	"DRAFT",
	"POSTED",
	"CANCELLED",
] as const satisfies readonly CustomerInvoiceStatus[];

export const ciStatusMap: StatusMap<CustomerInvoiceStatus> = {
	DRAFT: { label: "Nháp", tone: "neutral" },
	POSTED: { label: "Đã ghi sổ", tone: "success" },
	CANCELLED: { label: "Đã huỷ", tone: "danger" },
};

export const ciStatusOptions = CUSTOMER_INVOICE_STATUSES.map((value) => ({
	value,
	label: ciStatusMap[value].label,
}));

export const collectStatusMap: StatusMap<InvoicePaymentStatus> = {
	UNPAID: { label: "Chưa thu", tone: "warning" },
	PARTIAL: { label: "Thu một phần", tone: "info" },
	PAID: { label: "Đã thu đủ", tone: "success" },
};

export const collectStatusOptions = INVOICE_PAYMENT_STATUSES.map((value) => ({
	value,
	label: collectStatusMap[value].label,
}));

export const ciLineTypeLabels: Record<CustomerInvoiceLineType, string> = {
	GOODS: "Hàng",
	OTHER: "Khoản khác",
};

export const MAX_PICK_DOCS = 50;

export function invoiceNo(doc: {
	series: string | null;
	number: string | null;
}): string | null {
	if (!doc.number) return null;
	return doc.series ? `${doc.series} · ${doc.number}` : doc.number;
}

export function docTitle(kind: CustomerInvoiceKind) {
	switch (kind) {
		case "INVOICE":
			return "hoá đơn bán";
		case "CREDIT_NOTE":
			return "hoá đơn điều chỉnh giảm";
		case "OPENING":
			return "số dư nợ đầu kỳ";
	}
}
