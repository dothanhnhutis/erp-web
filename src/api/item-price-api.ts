import { getFile } from "#/lib/file-export";
import type { FetchAPI } from "./api";
import type { Currency, DateString, Decimal, Page, PageQuery } from "./types";
import type { ItemRef, ItemType, VendorRef } from "./vendor-api";

export type PriceUnit = {
	code: string;
	name: string;
	base_per_unit: Decimal;
};

export type PricedLot = {
	id: string;
	lot_code: string;
	unit_cost_vnd: Decimal;
	unit_cost_vnd_with_vat: Decimal;
};

export type PurchasePoint = {
	gr_line_id: string;
	gr_id: string;
	gr_number: string;
	received_at: string;
	purchase_order: { id: string; po_number: string } | null;
	vendor: VendorRef | null;
	seller_name: string | null;
	currency: Currency;
	exchange_rate: Decimal;
	qty: Decimal;
	unit_price: Decimal;
	unit_price_vnd: Decimal;
	unit_price_vnd_with_vat: Decimal;
	vat_rate_pct: Decimal;
	lot: PricedLot | null;
};

export type PriceRange = { min: Decimal; max: Decimal; avg: Decimal };

export type ItemPrice = {
	item: ItemRef;
	unit: PriceUnit;
	last: PurchasePoint | null;
	purchase_count: number;
	purchased_qty: Decimal;
	price_vnd: PriceRange | null;
	price_vnd_with_vat: PriceRange | null;
	stock_qty: Decimal;
	stock_cost_vnd: Decimal | null;
	stock_cost_vnd_with_vat: Decimal | null;
	stock_value_vnd: Decimal;
	stock_value_vnd_with_vat: Decimal;
};

export type ItemPriceQuery = PageQuery & {
	item_type?: ItemType;
	vendor_id?: string;
	date_from?: DateString;
	date_to?: DateString;
	priced_only?: boolean;
	include_inactive?: boolean;
};

export type PriceHistoryQuery = {
	vendor_id?: string;
	date_from?: DateString;
	date_to?: DateString;
};

export type ItemPriceHistory = {
	item: ItemRef;
	unit: PriceUnit;
	entries: PurchasePoint[];
};

export type LastOrderPrice = {
	po_id: string;
	po_number: string;
	order_date: DateString;
	currency: Currency;
	exchange_rate: Decimal;
	uom_code: string;
	conversion_factor: Decimal;
	unit_price: Decimal;
	unit_price_base: Decimal;
	vat_rate_pct: Decimal;
};

export class ItemPriceApi {
	constructor(private readonly http: FetchAPI) {}

	list(query: ItemPriceQuery) {
		return this.http.get<Page<ItemPrice>>("", { params: query });
	}

	export(query: ItemPriceQuery) {
		return getFile(this.http, "/export", query);
	}

	history(itemId: string, query: PriceHistoryQuery) {
		return this.http.get<ItemPriceHistory>(`/${itemId}/history`, {
			params: query,
		});
	}

	async lastOrder(itemId: string, vendorId: string) {
		const res = await this.http.get<LastOrderPrice | null>("/last-order", {
			params: { item_id: itemId, vendor_id: vendorId },
		});
		return res.data;
	}
}
