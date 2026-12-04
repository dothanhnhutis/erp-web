import type { Notification } from "#/api/notification-api";

/** Trang mở khi bấm thông báo (theo `entity_type` + `entity_id`); null = không có trang */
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
			// Kỳ trên đường dẫn là `YYYY-MM` (lấy từ `data.period`)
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
		default:
			return null;
	}
}
