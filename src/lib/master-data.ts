import * as z from "zod";

export function normalizeCode(code: string) {
	return code.trim().toUpperCase();
}

export function codeSchema(maxChars: number) {
	const message = `Mã chỉ gồm chữ cái không dấu, số và . _ - (bắt đầu bằng chữ hoặc số, tối đa ${maxChars} ký tự)`;
	return z
		.string()
		.trim()
		.min(1, "Vui lòng nhập mã")
		.max(maxChars, message)
		.regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, message);
}

export function nameSchema(maxChars: number, label = "tên") {
	return z
		.string()
		.trim()
		.min(1, `Vui lòng nhập ${label}`)
		.max(
			maxChars,
			`${label[0].toUpperCase()}${label.slice(1)} tối đa ${maxChars} ký tự`,
		);
}

export function optionalTextSchema(maxChars: number, label: string) {
	return z.string().max(maxChars, `${label} tối đa ${maxChars} ký tự`);
}

export type DecimalLimit = {
	scale: number;
	intDigits: number;
	allowZero?: boolean;
};

export function normalizeDecimal(value: string) {
	return value.trim().replace(/\s/g, "").replace(",", ".").replace(/\.$/, "");
}

export function isValidDecimal(value: string, limit: DecimalLimit) {
	const match = /^(\d+)(?:\.(\d+))?$/.exec(normalizeDecimal(value));
	if (!match) return false;
	const int = match[1].replace(/^0+/, "");
	const frac = (match[2] ?? "").replace(/0+$/, "");
	if (int.length > limit.intDigits || frac.length > limit.scale) return false;
	if (!limit.allowZero && int === "" && frac === "") return false;
	return true;
}

export function decimalSchema(limit: DecimalLimit, message: string) {
	return z
		.string()
		.refine((v) => normalizeDecimal(v) !== "", "Vui lòng nhập giá trị")
		.refine(
			(v) => normalizeDecimal(v) === "" || isValidDecimal(v, limit),
			message,
		);
}

export function optionalDecimalSchema(limit: DecimalLimit, message: string) {
	return z
		.string()
		.refine(
			(v) => normalizeDecimal(v) === "" || isValidDecimal(v, limit),
			message,
		);
}

export function optionalIntSchema(min: number, max: number, message: string) {
	return z.string().refine((v) => {
		const text = v.trim();
		if (text === "") return true;
		if (!/^\d+$/.test(text)) return false;
		const n = Number(text);
		return n >= min && n <= max;
	}, message);
}

export function toOptionalDecimal(value: string) {
	const text = normalizeDecimal(value);
	return text === "" ? undefined : text;
}

export function toOptionalInt(value: string) {
	const text = value.trim();
	return text === "" ? undefined : Number(text);
}

export function sameDecimal(
	a: string | null | undefined,
	b: string | null | undefined,
) {
	const norm = (v: string | null | undefined) => {
		if (v == null || v === "") return "";
		const [int, frac = ""] = normalizeDecimal(v).split(".");
		const i = int.replace(/^0+(?=\d)/, "");
		const f = frac.replace(/0+$/, "");
		return f ? `${i}.${f}` : i;
	};
	return norm(a) === norm(b);
}

export function changedFields<T extends Record<string, unknown>>(
	next: T,
	prev: { [K in keyof T]?: unknown },
): Partial<T> {
	const out: Partial<T> = {};
	for (const key of Object.keys(next) as (keyof T)[]) {
		if ((next[key] ?? "") !== (prev[key] ?? "")) out[key] = next[key];
	}
	return out;
}
