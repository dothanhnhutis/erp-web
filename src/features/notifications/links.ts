import type { Notification } from "#/api/notification-api";

export function notificationLink(n: Notification) {
	const id = n.entity_id;
	switch (n.entity_type) {
		case "LOT":
			return id
				? ({ to: "/lots/$lotId", params: { lotId: id } } as const)
				: null;
		case "GOODS_RECEIPT":
			return id
				? ({ to: "/goods-receipts/$grId", params: { grId: id } } as const)
				: null;
		case "STOCK_OPENING":
			return id
				? ({
						to: "/stock-openings/$openingId",
						params: { openingId: id },
					} as const)
				: null;
		case "PURCHASE_ORDER":
			return id
				? ({ to: "/purchase-orders/$poId", params: { poId: id } } as const)
				: null;
		case "STOCK_COUNT":
			return id
				? ({ to: "/stock-counts/$countId", params: { countId: id } } as const)
				: null;
		case "INVENTORY_PERIOD": {
			const period = n.data.period;
			return typeof period === "string"
				? ({ to: "/inventory-periods/$period", params: { period } } as const)
				: ({ to: "/inventory-periods" } as const);
		}
		case "STOCK_ALERT":
			return { to: "/stock/alerts" } as const;
		case "BOM":
			return id
				? ({ to: "/boms/$bomId", params: { bomId: id } } as const)
				: null;
		case "PRODUCTION_ORDER":
			return id
				? ({
						to: "/production-orders/$orderId",
						params: { orderId: id },
					} as const)
				: null;
		case "VENDOR_INVOICE":
			return id
				? ({
						to: "/vendor-invoices/$invoiceId",
						params: { invoiceId: id },
					} as const)
				: null;
		case "VENDOR_PAYMENT":
			return id
				? ({
						to: "/vendor-payments/$paymentId",
						params: { paymentId: id },
					} as const)
				: null;
		case "CUSTOMER_RECEIPT":
			return id
				? ({
						to: "/customer-receipts/$receiptId",
						params: { receiptId: id },
					} as const)
				: null;
		case "STOCK_ISSUE":
			return id
				? ({
						to: "/stock-issues/$issueId",
						params: { issueId: id },
					} as const)
				: null;
		case "PAYABLE":
			return { to: "/payables", search: { view: "invoices" } } as const;
		case "ITEM_SPEC":
			return id
				? ({ to: "/item-specs/$specId", params: { specId: id } } as const)
				: null;
		case "LOT_TEST_REPORT":
			return id
				? ({ to: "/test-reports/$reportId", params: { reportId: id } } as const)
				: null;
		case "BATCH_RECORD":
			return id
				? ({
						to: "/batch-records/$recordId",
						params: { recordId: id },
					} as const)
				: null;
		case "DEVIATION":
			return id
				? ({ to: "/deviations/$caseId", params: { caseId: id } } as const)
				: null;
		case "COMPLAINT":
			return id
				? ({ to: "/complaints/$caseId", params: { caseId: id } } as const)
				: null;
		case "CONTROLLED_DOCUMENT":
			return id
				? ({ to: "/documents/$caseId", params: { caseId: id } } as const)
				: null;
		case "INTERNAL_AUDIT":
			return id
				? ({ to: "/internal-audits/$caseId", params: { caseId: id } } as const)
				: null;
		case "TRAINING":
			return id
				? ({ to: "/trainings/$caseId", params: { caseId: id } } as const)
				: null;
		default:
			return null;
	}
}
