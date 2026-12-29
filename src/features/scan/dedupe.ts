export const SCAN_DEDUPE_MS = 2000;
export const SCAN_GONE_FRAMES = 4;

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
	const handled = new Map<string, { at: number; missed: number }>();
	return (codes: readonly string[], now: number, ready = true) => {
		for (const [code, seen] of handled) {
			if (codes.includes(code)) continue;
			seen.missed += 1;
			if (
				now - seen.at >= windowMs ||
				(codes.length > 0 && seen.missed >= SCAN_GONE_FRAMES)
			)
				handled.delete(code);
		}
		for (const code of codes) {
			const seen = handled.get(code);
			if (seen) {
				seen.at = now;
				seen.missed = 0;
			}
		}
		if (!ready) return undefined;
		const fresh = codes.find((code) => code && !handled.has(code));
		if (fresh) handled.set(fresh, { at: now, missed: 0 });
		return fresh;
	};
}
