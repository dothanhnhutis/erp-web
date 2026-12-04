import * as z from "zod";
import type { PartialDate } from "#/api/stock-types";

// Ngày "có thể chỉ ghi tháng" của erp-be: `YYYY-MM-DD` hoặc `YYYY-MM`
// (hạn dùng / NSX in trên bao bì thường chỉ có tháng).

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

/** `"2027-03"` → `"03/2027"`, `"2027-03-15"` → `"15/03/2027"`, rỗng → `"—"` */
export function formatPartialDate(value: PartialDate | null | undefined) {
	if (!value) return "—";
	const day = DAY_RE.exec(value);
	if (day) return `${day[3]}/${day[2]}/${day[1]}`;
	const month = MONTH_RE.exec(value);
	if (month) return `${month[2]}/${month[1]}`;
	return value;
}

/** Dạng ngày đầy đủ để so sánh: tháng → ngày 01 (cùng quy ước với BE) */
export function partialDateStart(value: PartialDate): string {
	return isMonthOnly(value) ? `${value}-01` : value;
}

/** So sánh hai PartialDate (âm: a trước b) */
export function comparePartialDate(a: PartialDate, b: PartialDate): number {
	return partialDateStart(a).localeCompare(partialDateStart(b));
}

/** Ô PartialDate tuỳ chọn trong form (chuỗi rỗng = không nhập) */
export const optionalPartialDateSchema = (label: string) =>
	z
		.string()
		.refine(
			(v) => !v || isValidPartialDate(v),
			`${label} phải là ngày (dd/mm/yyyy) hoặc tháng (mm/yyyy)`,
		);

/** Hạn dùng phải sau ngày sản xuất (khi có cả hai) */
export function expiryAfterMfg(mfg: string, expiry: string): boolean {
	if (!mfg || !expiry) return true;
	if (!isValidPartialDate(mfg) || !isValidPartialDate(expiry)) return true;
	return comparePartialDate(expiry, mfg) > 0;
}
