export const SCAN_DEDUPE_MS = 2000;

export function normalizeScanCode(raw: string) {
	return Array.from(raw)
		.filter((ch) => {
			const c = ch.charCodeAt(0);
			return c > 0x1f && c !== 0x7f;
		})
		.join("")
		.trim()
		.toUpperCase();
}

export function createScanDeduper(windowMs = SCAN_DEDUPE_MS) {
	let last: { code: string; at: number } | null = null;
	return (code: string, now: number) => {
		if (!code) return false;
		if (last && last.code === code && now - last.at < windowMs) {
			last.at = now;
			return false;
		}
		last = { code, at: now };
		return true;
	};
}
