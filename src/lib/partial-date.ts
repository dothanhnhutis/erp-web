import * as z from "zod";
import type { PartialDate } from "#/api/stock-types";

const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MONTH_RE = /^(\d{4})-(\d{2})$/;

export function isMonthOnly(value: string | null | undefined): boolean {
	return !!value && MONTH_RE.test(value);
}

export function isValidPartialDate(value: string): boolean {
	const day = DAY_RE.exec(value);
	if (day) {
		const [, y, m, d] = day.map(Number);
		const date = new Date(Date.UTC(y, m - 1, d));
		return (
			date.getUTCFullYear() === y &&
			date.getUTCMonth() === m - 1 &&
			date.getUTCDate() === d
		);
	}
	const month = MONTH_RE.exec(value);
	if (month) {
		const m = Number(month[2]);
		return m >= 1 && m <= 12;
	}
	return false;
}

export function formatPartialDate(value: PartialDate | null | undefined) {
	if (!value) return "—";
	const day = DAY_RE.exec(value);
	if (day) return `${day[3]}/${day[2]}/${day[1]}`;
	const month = MONTH_RE.exec(value);
	if (month) return `${month[2]}/${month[1]}`;
	return value;
}

export function partialDateStart(value: PartialDate): string {
	return isMonthOnly(value) ? `${value}-01` : value;
}

export function comparePartialDate(a: PartialDate, b: PartialDate): number {
	return partialDateStart(a).localeCompare(partialDateStart(b));
}

export const optionalPartialDateSchema = (label: string) =>
	z
		.string()
		.refine(
			(v) => !v || isValidPartialDate(v),
			`${label} phải là ngày (dd/mm/yyyy) hoặc tháng (mm/yyyy)`,
		);

const TYPED_DAY_RE = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/;
const TYPED_DAY_DIGITS_RE = /^(\d{2})(\d{2})(\d{4})$/;
const TYPED_MONTH_RE = /^(\d{1,2})[/.-](\d{4})$/;
const TYPED_MONTH_DIGITS_RE = /^(\d{2})(\d{4})$/;

const pad2 = (v: string) => v.padStart(2, "0");

export function parseTypedPartialDate(
	text: string,
	month: boolean,
): string | null {
	const t = text.trim();
	if (month) {
		const m = TYPED_MONTH_RE.exec(t) ?? TYPED_MONTH_DIGITS_RE.exec(t);
		if (!m) return null;
		const value = `${m[2]}-${pad2(m[1])}`;
		return isValidPartialDate(value) ? value : null;
	}
	const d = TYPED_DAY_RE.exec(t) ?? TYPED_DAY_DIGITS_RE.exec(t);
	if (!d) return null;
	const value = `${d[3]}-${pad2(d[2])}-${pad2(d[1])}`;
	return isValidPartialDate(value) ? value : null;
}

export function maskTypedPartialDate(
	raw: string,
	month: boolean,
	deleting = false,
): string {
	const sizes = month ? [2, 4] : [2, 2, 4];
	const parts: string[] = [];
	let current = "";
	for (const ch of raw) {
		const last = parts.length === sizes.length - 1;
		if (/\d/.test(ch)) {
			if (last && current.length === sizes[parts.length]) break;
			current += ch;
			if (!last && current.length === sizes[parts.length]) {
				parts.push(current);
				current = "";
			}
		} else if ("/-. ".includes(ch) && current && !last) {
			parts.push(current.padStart(sizes[parts.length], "0"));
			current = "";
		}
	}
	const text = parts.length ? [...parts, current].join("/") : current;
	return deleting && text.endsWith("/") ? text.slice(0, -1) : text;
}

export function typedPartialDate(value: string): string {
	return value && isValidPartialDate(value) ? formatPartialDate(value) : value;
}

export function convertPartialDate(value: string, month: boolean): string {
	if (!value || !isValidPartialDate(value)) return "";
	if (isMonthOnly(value) === month) return value;
	return month ? value.slice(0, 7) : `${value}-01`;
}

export function initialMonthMode(mfg?: string | null, expiry?: string | null) {
	return expiry ? isMonthOnly(expiry) : isMonthOnly(mfg);
}

export const SAME_PRECISION_MESSAGE =
	"Ngày sản xuất và hạn dùng phải cùng nhập theo ngày hoặc cùng theo tháng";

export function samePrecision(mfg: string, expiry: string): boolean {
	if (!mfg || !expiry) return true;
	if (!isValidPartialDate(mfg) || !isValidPartialDate(expiry)) return true;
	return isMonthOnly(mfg) === isMonthOnly(expiry);
}

export function expiryAfterMfg(mfg: string, expiry: string): boolean {
	if (!mfg || !expiry) return true;
	if (!isValidPartialDate(mfg) || !isValidPartialDate(expiry)) return true;
	return comparePartialDate(expiry, mfg) > 0;
}
