import type { FetchAPI } from "./api";
import type { Page } from "./types";

// Thông báo trong app (`/notifications`): hộp thư của chính user + tuỳ chọn email.
// Realtime qua SSE `GET /notifications/stream` (xem `features/notifications/use-notification-stream`).

export type NotificationType =
	| "LOT_QC_PENDING"
	| "PO_CONFIRMED"
	| "LOT_RELEASED"
	| "LOT_REJECTED"
	| "STOCK_COUNT_COUNTED"
	| "INVENTORY_PERIOD_REOPENED"
	| "STOCK_ALERT_DIGEST"
	| "BOM_PENDING_APPROVAL"
	| "PRODUCTION_ORDER_RELEASED"
	| "PRODUCTION_SHORTAGE"
	| "VENDOR_INVOICE_VARIANCE";

export type NotificationSeverity = "INFO" | "WARNING" | "CRITICAL";

/** Loại chứng từ để mở khi bấm thông báo */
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
	| "VENDOR_INVOICE";

export type Notification = {
	id: string;
	type: NotificationType;
	severity: NotificationSeverity;
	title: string;
	body: string;
	entity_type: NotificationEntity | null;
	entity_id: string | null;
	/** Mã để hiển thị theo loại (vd `{ po_number }`, `{ period: "2026-11" }`) */
	data: Record<string, unknown>;
	/** null = hệ thống */
	created_by: { id: string; username: string | null } | null;
	created_at: string;
	read_at: string | null;
};

/** Mới nhất trước */
export type NotificationListQuery = {
	page?: number;
	page_size?: number;
	unread_only?: boolean;
	type?: NotificationType;
};

export type UnreadCount = { count: number };

/** Một loại thông báo user nhận được (trong app luôn bật; đây chỉ là email) */
export type NotificationPreference = {
	type: NotificationType;
	label: string;
	email_enabled: boolean;
	/** Giá trị khi user chưa tự chọn */
	email_default: boolean;
};

export type UpdatePreferencesInput = {
	/** 1–50 loại; chỉ các loại gửi lên bị đổi */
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

	/** 204 */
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
