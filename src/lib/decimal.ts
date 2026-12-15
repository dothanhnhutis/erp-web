import { normalizeDecimal } from "./master-data";

export type DecimalInput = string | number | bigint | null | undefined;

type Scaled = { int: bigint; scale: number };

const DECIMAL_RE = /^([+-])?(\d*)(?:\.(\d*))?$/;

function parse(value: DecimalInput): Scaled {
	if (value == null) return { int: 0n, scale: 0 };
	if (typeof value === "bigint") return { int: value, scale: 0 };
	const text =
		typeof value === "number"
			? Number.isFinite(value)
				? value.toString()
				: "0"
			: normalizeDecimal(value);
	const plain = /e/i.test(text) ? Number(text).toFixed(20) : text;
	const m = DECIMAL_RE.exec(plain);
	if (!m || (!m[2] && !m[3])) return { int: 0n, scale: 0 };
	const frac = m[3] ?? "";
	const int = BigInt(`${m[2] || "0"}${frac}`);
	return { int: m[1] === "-" ? -int : int, scale: frac.length };
}

const pow10 = (n: number) => 10n ** BigInt(n);

function align(a: Scaled, b: Scaled): [bigint, bigint, number] {
	const scale = Math.max(a.scale, b.scale);
	return [
		a.int * pow10(scale - a.scale),
		b.int * pow10(scale - b.scale),
		scale,
	];
}

function format({ int, scale }: Scaled): string {
	const negative = int < 0n;
	let digits = (negative ? -int : int).toString();
	if (scale > 0) {
		digits = digits.padStart(scale + 1, "0");
		const head = digits.slice(0, -scale);
		const tail = digits.slice(-scale).replace(/0+$/, "");
		digits = tail ? `${head}.${tail}` : head;
	}
	return negative && digits !== "0" ? `-${digits}` : digits;
}

function rescale({ int, scale }: Scaled, target: number): Scaled {
	if (target >= scale)
		return { int: int * pow10(target - scale), scale: target };
	const factor = pow10(scale - target);
	const q = int / factor;
	const r = int % factor;
	const abs = r < 0n ? -r : r;
	const bump = abs * 2n >= factor ? (int < 0n ? -1n : 1n) : 0n;
	return { int: q + bump, scale: target };
}

export const dec = {
	str: (a: DecimalInput) => format(parse(a)),

	add: (a: DecimalInput, b: DecimalInput) => {
		const [x, y, scale] = align(parse(a), parse(b));
		return format({ int: x + y, scale });
	},

	sub: (a: DecimalInput, b: DecimalInput) => {
		const [x, y, scale] = align(parse(a), parse(b));
		return format({ int: x - y, scale });
	},

	mul: (a: DecimalInput, b: DecimalInput, scale?: number) => {
		const x = parse(a);
		const y = parse(b);
		const exact = { int: x.int * y.int, scale: x.scale + y.scale };
		return format(scale === undefined ? exact : rescale(exact, scale));
	},

	div: (a: DecimalInput, b: DecimalInput, scale = 6) => {
		const x = parse(a);
		const y = parse(b);
		if (y.int === 0n) return "0";
		const extra = scale + 1;
		const num = x.int * pow10(extra + y.scale);
		const den = y.int * pow10(x.scale);
		return format(rescale({ int: num / den, scale: extra }, scale));
	},

	round: (a: DecimalInput, scale: number) => format(rescale(parse(a), scale)),

	trunc: (a: DecimalInput, scale: number) => {
		const x = parse(a);
		if (scale >= x.scale) return format(x);
		return format({ int: x.int / pow10(x.scale - scale), scale });
	},

	neg: (a: DecimalInput) => {
		const x = parse(a);
		return format({ int: -x.int, scale: x.scale });
	},

	abs: (a: DecimalInput) => {
		const x = parse(a);
		return format({ int: x.int < 0n ? -x.int : x.int, scale: x.scale });
	},

	sum: (values: Iterable<DecimalInput>) => {
		let acc: Scaled = { int: 0n, scale: 0 };
		for (const v of values) {
			const [x, y, scale] = align(acc, parse(v));
			acc = { int: x + y, scale };
		}
		return format(acc);
	},

	cmp: (a: DecimalInput, b: DecimalInput): -1 | 0 | 1 => {
		const [x, y] = align(parse(a), parse(b));
		return x < y ? -1 : x > y ? 1 : 0;
	},

	sign: (a: DecimalInput): -1 | 0 | 1 => {
		const x = parse(a).int;
		return x < 0n ? -1 : x > 0n ? 1 : 0;
	},

	isZero: (a: DecimalInput) => parse(a).int === 0n,
	gt: (a: DecimalInput, b: DecimalInput) => dec.cmp(a, b) > 0,
	gte: (a: DecimalInput, b: DecimalInput) => dec.cmp(a, b) >= 0,
	lt: (a: DecimalInput, b: DecimalInput) => dec.cmp(a, b) < 0,
	lte: (a: DecimalInput, b: DecimalInput) => dec.cmp(a, b) <= 0,

	max: (a: DecimalInput, b: DecimalInput) =>
		dec.cmp(a, b) >= 0 ? dec.str(a) : dec.str(b),
	min: (a: DecimalInput, b: DecimalInput) =>
		dec.cmp(a, b) <= 0 ? dec.str(a) : dec.str(b),

	positive: (a: DecimalInput) => (dec.sign(a) > 0 ? dec.str(a) : "0"),
};
