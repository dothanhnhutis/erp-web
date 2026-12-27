import { describe, expect, it } from "vitest";
import type { Notification } from "#/api/notification-api";
import { notificationLink } from "./links";

const n = (patch: Partial<Notification>) =>
	({
		id: "n1",
		type: "PO_CONFIRMED",
		severity: "INFO",
		title: "",
		body: "",
		entity_type: null,
		entity_id: null,
		data: {},
		created_by: null,
		created_at: "2026-12-04T00:00:00Z",
		read_at: null,
		...patch,
	}) as Notification;

describe("notificationLink", () => {
	it("mở chứng từ theo entity", () => {
		expect(
			notificationLink(n({ entity_type: "PURCHASE_ORDER", entity_id: "p1" })),
		).toEqual({ to: "/purchase-orders/$poId", params: { poId: "p1" } });
		expect(
			notificationLink(n({ entity_type: "PRODUCTION_ORDER", entity_id: "o1" })),
		).toEqual({
			to: "/production-orders/$orderId",
			params: { orderId: "o1" },
		});
	});

	it("kỳ kho lấy từ data.period", () => {
		expect(
			notificationLink(
				n({ entity_type: "INVENTORY_PERIOD", data: { period: "2026-11" } }),
			),
		).toEqual({
			to: "/inventory-periods/$period",
			params: { period: "2026-11" },
		});
		expect(notificationLink(n({ entity_type: "INVENTORY_PERIOD" }))).toEqual({
			to: "/inventory-periods",
		});
	});

	it("cảnh báo kho → trang cảnh báo; thiếu id / không có entity → null", () => {
		expect(
			notificationLink(n({ entity_type: "STOCK_ALERT", entity_id: "x" })),
		).toEqual({ to: "/stock/alerts" });
		expect(notificationLink(n({ entity_type: "LOT" }))).toBeNull();
		expect(
			notificationLink(n({ entity_type: "VENDOR_PAYMENT", entity_id: "v1" })),
		).toEqual({
			to: "/vendor-payments/$paymentId",
			params: { paymentId: "v1" },
		});
		expect(
			notificationLink(n({ entity_type: "CUSTOMER_RECEIPT", entity_id: "r1" })),
		).toEqual({
			to: "/customer-receipts/$receiptId",
			params: { receiptId: "r1" },
		});
		expect(
			notificationLink(n({ entity_type: "STOCK_ISSUE", entity_id: "i1" })),
		).toEqual({
			to: "/stock-issues/$issueId",
			params: { issueId: "i1" },
		});
		expect(
			notificationLink(n({ entity_type: "PAYABLE", entity_id: "x" })),
		).toEqual({ to: "/payables", search: { view: "invoices" } });
		expect(
			notificationLink(n({ entity_type: "ITEM_SPEC", entity_id: "s1" })),
		).toEqual({ to: "/item-specs/$specId", params: { specId: "s1" } });
		expect(
			notificationLink(n({ entity_type: "LOT_TEST_REPORT", entity_id: "t1" })),
		).toEqual({ to: "/test-reports/$reportId", params: { reportId: "t1" } });
		expect(
			notificationLink(n({ entity_type: "BATCH_RECORD", entity_id: "b1" })),
		).toEqual({ to: "/batch-records/$recordId", params: { recordId: "b1" } });
		expect(
			notificationLink(n({ entity_type: "DEVIATION", entity_id: "d1" })),
		).toEqual({ to: "/deviations/$caseId", params: { caseId: "d1" } });
		expect(
			notificationLink(n({ entity_type: "COMPLAINT", entity_id: "c1" })),
		).toEqual({ to: "/complaints/$caseId", params: { caseId: "c1" } });
		expect(
			notificationLink(
				n({ entity_type: "CONTROLLED_DOCUMENT", entity_id: "q1" }),
			),
		).toEqual({ to: "/documents/$caseId", params: { caseId: "q1" } });
		expect(
			notificationLink(n({ entity_type: "INTERNAL_AUDIT", entity_id: "q1" })),
		).toEqual({ to: "/internal-audits/$caseId", params: { caseId: "q1" } });
		expect(
			notificationLink(n({ entity_type: "TRAINING", entity_id: "q1" })),
		).toEqual({ to: "/trainings/$caseId", params: { caseId: "q1" } });
		expect(notificationLink(n({}))).toBeNull();
	});
});
