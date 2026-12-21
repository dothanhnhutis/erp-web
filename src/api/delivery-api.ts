import { FetchAPI } from "./api";
import type { DeliveryStatus } from "./stock-issue-api";
import type { PartialDate } from "./stock-types";
import type { Decimal } from "./types";

export type PublicDelivery = {
	company: { name: string; phone: string };
	issue_number: string;
	issued_at: string;
	cancelled: boolean;
	customer_name: string | null;
	ship_address: string | null;
	lines: {
		line_no: number;
		item_code: string;
		item_name: string;
		lot_code: string;
		market_lot_code: string | null;
		expiry_date: PartialDate | null;
		uom_code: string;
		uom_name: string;
		qty: Decimal;
	}[];
	total_qty: Decimal;
	status: DeliveryStatus;
	receiver_name: string | null;
	note: string | null;
	confirmed_at: string | null;
};

export type ConfirmDeliveryInput = {
	status: Exclude<DeliveryStatus, "PENDING">;
	receiver_name: string;
	receiver_phone?: string;
	note?: string;
};

export class DeliveryApi {
	private readonly http: FetchAPI;

	constructor(baseUrl: string) {
		this.http = FetchAPI.create({
			baseUrl,
			credentials: "omit",
			headers: { Accept: "application/json" },
		});
	}

	get(token: string) {
		return this.http.get<PublicDelivery>(`/${encodeURIComponent(token)}`);
	}

	confirm(token: string, input: ConfirmDeliveryInput) {
		return this.http.post<PublicDelivery>(
			`/${encodeURIComponent(token)}/confirm`,
			input,
		);
	}
}
