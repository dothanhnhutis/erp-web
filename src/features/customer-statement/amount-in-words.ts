import { dec } from "#/lib/decimal";

const DIGITS = [
	"không",
	"một",
	"hai",
	"ba",
	"bốn",
	"năm",
	"sáu",
	"bảy",
	"tám",
	"chín",
];

const BILLION = 1_000_000_000n;

function readTriple(n: number, full: boolean): string[] {
	const hundreds = Math.floor(n / 100);
	const tens = Math.floor((n % 100) / 10);
	const units = n % 10;
	const words: string[] = [];
	if (full || hundreds > 0) words.push(DIGITS[hundreds], "trăm");
	if (tens === 0) {
		if (units > 0 && words.length > 0) words.push("linh");
	} else if (tens === 1) {
		words.push("mười");
	} else {
		words.push(DIGITS[tens], "mươi");
	}
	if (units === 0) return words;
	if (units === 1 && tens >= 2) words.push("mốt");
	else if (units === 4 && tens >= 2) words.push("tư");
	else if (units === 5 && tens >= 1) words.push("lăm");
	else words.push(DIGITS[units]);
	return words;
}

function readBelowBillion(n: number, leading: boolean): string[] {
	const groups: [number, string | null][] = [
		[Math.floor(n / 1_000_000), "triệu"],
		[Math.floor((n % 1_000_000) / 1000), "nghìn"],
		[n % 1000, null],
	];
	const words: string[] = [];
	for (const [value, scale] of groups) {
		if (value === 0) continue;
		words.push(...readTriple(value, !leading || words.length > 0));
		if (scale) words.push(scale);
	}
	return words;
}

function readInteger(n: bigint, leading = true): string[] {
	if (n < BILLION) return readBelowBillion(Number(n), leading);
	const high = n / BILLION;
	const low = n % BILLION;
	const words = [...readInteger(high, leading), "tỷ"];
	if (low > 0n) words.push(...readBelowBillion(Number(low), false));
	return words;
}

export function numberToWords(value: string | number | bigint): string {
	const n = BigInt(dec.trunc(dec.abs(String(value)), 0));
	if (n === 0n) return DIGITS[0];
	return readInteger(n).join(" ");
}

const UNITS: Record<string, { main: string; minor: string | null }> = {
	VND: { main: "đồng", minor: null },
	USD: { main: "đô la Mỹ", minor: "xu" },
};

const capitalize = (text: string) =>
	text.charAt(0).toLocaleUpperCase("vi-VN") + text.slice(1);

export function amountInWords(amount: string, currency = "VND"): string {
	const unit = UNITS[currency] ?? { main: currency, minor: "xu" };
	const abs = dec.abs(amount);
	if (!unit.minor) {
		return capitalize(`${numberToWords(dec.round(abs, 0))} ${unit.main}`);
	}
	const cents = dec.round(abs, 2);
	const whole = dec.trunc(cents, 0);
	const minor = dec.mul(dec.sub(cents, whole), 100, 0);
	const main = `${numberToWords(whole)} ${unit.main}`;
	return capitalize(
		dec.isZero(minor) ? main : `${main} ${numberToWords(minor)} ${unit.minor}`,
	);
}
