import type { FetchAPI } from "./api";
import type { Page } from "./types";

export type NotificationType =
	| "LOT_QC_PENDING"
	| "PO_CONFIRMED"
	| "LOT_RELEASED"
	| "LOT_REJECTED"
	| "LOT_RETEST_DUE"
	| "STOCK_COUNT_COUNTED"
	| "INVENTORY_PERIOD_REOPENED"
	| "STOCK_ALERT_DIGEST"
	| "BOM_PENDING_APPROVAL"
	| "PRODUCTION_ORDER_RELEASED"
	| "PRODUCTION_SHORTAGE"
	| "VENDOR_INVOICE_VARIANCE"
	| "VENDOR_PAYMENT_PENDING_APPROVAL"
	| "VENDOR_INVOICE_DUE_DIGEST"
	| "CUSTOMER_RECEIPT_PENDING_APPROVAL"
	| "DELIVERY_PROBLEM"
	| "QUALITY_PENDING_REVIEW";

export type NotificationSeverity = "INFO" | "WARNING" | "CRITICAL";

export type NotificationEntity =
	| "LOT"
	| "GOODS_RECEIPT"
	| "STOCK_OPENING"
	| "PURCHASE_ORDER"
	| "STOCK_COUNT"
	| "INVENTORY_PERIOD"
	| "STOCK_ALERT"
	| "BOM"
	| "PRODUCTION_ORDER"
	| "VENDOR_INVOICE"
	| "VENDOR_PAYMENT"
	| "CUSTOMER_RECEIPT"
	| "STOCK_ISSUE"
	| "PAYABLE"
	| "ITEM_SPEC"
	| "LOT_TEST_REPORT"
	| "BATCH_RECORD"
	| "DEVIATION"
	| "COMPLAINT"
	| "CONTROLLED_DOCUMENT"
	| "INTERNAL_AUDIT"
	| "TRAINING";

export type Notification = {
	id: string;
	type: NotificationType;
	severity: NotificationSeverity;
	title: string;
	body: string;
	entity_type: NotificationEntity | null;
	entity_id: string | null;
	data: Record<string, unknown>;
	created_by: { id: string; username: string | null } | null;
	created_at: string;
	read_at: string | null;
};

export type NotificationListQuery = {
	page?: number;
	page_size?: number;
	unread_only?: boolean;
	type?: NotificationType;
};

export type UnreadCount = { count: number };

export type NotificationPreference = {
	type: NotificationType;
	label: string;
	email_enabled: boolean;
	email_default: boolean;
};

export type UpdatePreferencesInput = {
	items: { type: NotificationType; email_enabled: boolean }[];
};

export class NotificationApi {
	constructor(private readonly http: FetchAPI) {}

	list(query: NotificationListQuery) {
		return this.http.get<Page<Notification>>("", { params: query });
	}

	unreadCount() {
		return this.http.get<UnreadCount>("/unread-count");
	}

	markRead(id: string) {
		return this.http.post<void>(`/${id}/read`);
	}

	markAllRead() {
		return this.http.post<{ updated: number }>("/read-all");
	}

	preferences() {
		return this.http.get<NotificationPreference[]>("/preferences");
	}

	updatePreferences(input: UpdatePreferencesInput) {
		return this.http.put<NotificationPreference[]>("/preferences", input);
	}
}
