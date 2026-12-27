import type {
	NotificationSeverity,
	NotificationType,
} from "#/api/notification-api";

export const NOTIFICATION_TYPES = [
	"LOT_QC_PENDING",
	"PO_CONFIRMED",
	"LOT_RELEASED",
	"LOT_REJECTED",
	"LOT_RETEST_DUE",
	"STOCK_COUNT_COUNTED",
	"INVENTORY_PERIOD_REOPENED",
	"STOCK_ALERT_DIGEST",
	"BOM_PENDING_APPROVAL",
	"PRODUCTION_ORDER_RELEASED",
	"PRODUCTION_SHORTAGE",
	"VENDOR_INVOICE_VARIANCE",
	"VENDOR_PAYMENT_PENDING_APPROVAL",
	"VENDOR_INVOICE_DUE_DIGEST",
	"CUSTOMER_RECEIPT_PENDING_APPROVAL",
	"DELIVERY_PROBLEM",
	"QUALITY_PENDING_REVIEW",
] as const satisfies readonly NotificationType[];

export const severityDot: Record<NotificationSeverity, string> = {
	INFO: "bg-sky-500",
	WARNING: "bg-amber-500",
	CRITICAL: "bg-destructive",
};
