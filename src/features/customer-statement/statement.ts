import type { StatementDocKind } from "#/api/customer-api";
import type { Currency } from "#/api/types";
import { dec } from "#/lib/decimal";
import { formatMoney } from "#/lib/format";
import { amountInWords } from "./amount-in-words";

export const STATEMENT_CURRENCIES = ["VND", "USD"] as const;

export const docKindLabels: Record<StatementDocKind, string> = {
	OPENING: "Số dư đầu kỳ",
	INVOICE: "Hoá đơn bán",
	CREDIT_NOTE: "Điều chỉnh giảm",
	RECEIPT: "Phiếu thu",
};

export function docDate(ymd: string) {
	const [y, m, d] = ymd.split("-");
	return d && m && y ? `${d}/${m}/${y}` : ymd;
}

export function defaultPeriod(today: string) {
	return { from: `${today.slice(0, 8)}01`, to: today };
}

export function resolvePeriod(
	search: { from?: string; to?: string },
	today: string,
) {
	const fallback = defaultPeriod(today);
	const to = search.to ?? fallback.to;
	const from =
		search.from ?? (search.to ? defaultPeriod(search.to).from : fallback.from);
	return { from, to };
}

export function statementConclusion(
	closing: string,
	currency: Currency,
	to: string,
) {
	const date = docDate(to);
	const sign = dec.sign(closing);
	if (sign === 0)
		return `Tính đến ngày ${date}, hai bên không còn công nợ với nhau.`;
	const debtor = sign > 0 ? "Bên B còn nợ Bên A" : "Bên A còn nợ Bên B";
	return `Tính đến ngày ${date}, ${debtor} số tiền ${formatMoney(dec.abs(closing), currency)} (bằng chữ: ${amountInWords(closing, currency)}).`;
}
