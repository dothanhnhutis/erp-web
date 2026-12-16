import { dec } from "./decimal";
import { formatNumber, formatPrice } from "./format";
import { normalizeDecimal } from "./master-data";

export type PriceReference = {
	label: string;
	price: string | null | undefined;
};

export function priceGapWarning(
	input: string,
	references: PriceReference[],
	currency: string,
): string | undefined {
	const price = normalizeDecimal(input);
	if (!/^\d+(\.\d+)?$/.test(price)) return undefined;
	const gaps = references.flatMap(({ label, price: reference }) => {
		if (reference == null || dec.cmp(price, reference) === 0) return [];
		const diff = dec.sub(price, reference);
		const direction = dec.sign(diff) > 0 ? "Cao hơn" : "Thấp hơn";
		const shown = formatPrice(reference, currency);
		if (dec.isZero(reference)) return [`${direction} ${label} (${shown})`];
		const pct = dec.round(
			dec.mul(dec.div(dec.abs(diff), reference, 8), "100"),
			2,
		);
		const amount = dec.isZero(pct) ? "dưới 0,01" : formatNumber(pct);
		return [`${direction} ${label} ${amount}% (${shown})`];
	});
	return gaps.length > 0 ? `${gaps.join(". ")}.` : undefined;
}
