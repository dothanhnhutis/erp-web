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

export function expiryAfterMfg(mfg: string, expiry: string): boolean {
	if (!mfg || !expiry) return true;
	if (!isValidPartialDate(mfg) || !isValidPartialDate(expiry)) return true;
	return comparePartialDate(expiry, mfg) > 0;
}
