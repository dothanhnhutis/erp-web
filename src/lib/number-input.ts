/**
 * Ô nhập số kiểu Việt Nam: hiển thị `1.250.000,5` (chấm ngăn hàng nghìn, phẩy thập phân) nhưng
 * giá trị trong form vẫn là chuỗi chuẩn `1250000.5` mà BE / `lib/master-data` dùng.
 * Chỉ số không âm (mọi ô số hiện có đều không âm).
 */

/** Ký tự "có nghĩa" khi giữ vị trí con trỏ: chữ số và dấu thập phân hiển thị */
const SIGNIFICANT = /[\d,]/;

/** Chuỗi chuẩn (`1250000.5`, chấp nhận cả `1250000,5` cũ) → chuỗi hiển thị `1.250.000,5` */
export function formatDecimalInput(value: string | null | undefined): string {
	if (!value) return "";
	const clean = value.replace(/\s/g, "").replace(",", ".");
	const dot = clean.indexOf(".");
	const int = (dot === -1 ? clean : clean.slice(0, dot)).replace(/\D/g, "");
	const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
	if (dot === -1) return grouped;
	return `${grouped},${clean.slice(dot + 1).replace(/\D/g, "")}`;
}

/**
 * Chuỗi hiển thị (đang gõ) → chuỗi chuẩn. Dấu chấm là phân cách hàng nghìn (bỏ đi), dấu phẩy
 * đầu tiên là dấu thập phân, ký tự khác bị bỏ. Giữ `12,` → `12.` để người dùng gõ tiếp phần lẻ.
 */
export function parseDecimalInput(display: string): string {
	let int = "";
	let frac: string | null = null;
	for (const ch of display) {
		if (ch >= "0" && ch <= "9") {
			if (frac === null) int += ch;
			else frac += ch;
		} else if (ch === "," && frac === null) {
			frac = "";
		}
	}
	return frac === null ? int : `${int}.${frac}`;
}

/**
 * Chuỗi dán vào → dạng hiển thị (phẩy thập phân, không phân cách). Hiểu cả số chép từ app
 * (`1.250.000,5`, `1.000`) lẫn số dạng máy (`1250000.5`).
 */
export function normalizePastedNumber(text: string): string {
	const s = text.replace(/[\s ]/g, "");
	if (s.includes(",")) return s.replace(/\./g, "");
	const dots = s.split(".").length - 1;
	// Nhiều dấu chấm, hoặc đúng dạng nhóm nghìn (1.000 / 12.500.000) → phân cách hàng nghìn
	if (dots > 1 || /^\d{1,3}(\.\d{3})+$/.test(s)) return s.replace(/\./g, "");
	return s.replace(".", ",");
}

/** Số ký tự có nghĩa đứng trước vị trí `caret` */
export function significantBefore(text: string, caret: number): number {
	let n = 0;
	for (let i = 0; i < caret && i < text.length; i++) {
		if (SIGNIFICANT.test(text[i])) n++;
	}
	return n;
}

/** Vị trí con trỏ trong `text` ngay sau ký tự có nghĩa thứ `count` */
export function caretAfterSignificant(text: string, count: number): number {
	if (count <= 0) return 0;
	let n = 0;
	for (let i = 0; i < text.length; i++) {
		if (SIGNIFICANT.test(text[i])) n++;
		if (n === count) return i + 1;
	}
	return text.length;
}
