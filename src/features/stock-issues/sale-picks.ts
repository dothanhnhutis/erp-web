import globalServices from "#/api/global";
import {
	type DeliveryRequest,
	issueLinesFromPicks,
} from "#/features/sales-orders/delivery";

export async function pickSaleLines(
	requests: readonly DeliveryRequest[],
	issuedAt?: string,
) {
	const { data } = await globalServices.stock.pickSuggestions({
		issue_type: "SALE",
		issued_at: issuedAt,
		lines: requests.map((r) => r.input),
	});
	return issueLinesFromPicks(requests, data);
}
