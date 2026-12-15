const SIGNIFICANT = /[\d,]/;

export function formatDecimalInput(value: string | null | undefined): string {
	if (!value) return "";
	const clean = value.replace(/\s/g, "").replace(",", ".");
	const dot = clean.indexOf(".");
	const int = (dot === -1 ? clean : clean.slice(0, dot)).replace(/\D/g, "");
	const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
	if (dot === -1) return grouped;
	return `${grouped},${clean.slice(dot + 1).replace(/\D/g, "")}`;
}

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

export function normalizePastedNumber(text: string): string {
	const s = text.replace(/[\s ]/g, "");
	if (s.includes(",")) return s.replace(/\./g, "");
	const dots = s.split(".").length - 1;
	if (dots > 1 || /^\d{1,3}(\.\d{3})+$/.test(s)) return s.replace(/\./g, "");
	return s.replace(".", ",");
}

export function significantBefore(text: string, caret: number): number {
	let n = 0;
	for (let i = 0; i < caret && i < text.length; i++) {
		if (SIGNIFICANT.test(text[i])) n++;
	}
	return n;
}

export function caretAfterSignificant(text: string, count: number): number {
	if (count <= 0) return 0;
	let n = 0;
	for (let i = 0; i < text.length; i++) {
		if (SIGNIFICANT.test(text[i])) n++;
		if (n === count) return i + 1;
	}
	return text.length;
}
