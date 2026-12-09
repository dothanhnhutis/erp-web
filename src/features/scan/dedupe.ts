/** Camera đọc cùng một mã nhiều lần mỗi giây: bỏ qua mã vừa nhận trong `windowMs` */
export const SCAN_DEDUPE_MS = 2000;

/** Chuẩn hoá mã đọc được: bỏ khoảng trắng / ký tự điều khiển, viết hoa (mã nhãn luôn viết hoa) */
export function normalizeScanCode(raw: string) {
	// Máy quét kiểu bàn phím có thể gửi kèm ký tự điều khiển (STX / ETX / CR...)
	return Array.from(raw)
		.filter((ch) => {
			const c = ch.charCodeAt(0);
			return c > 0x1f && c !== 0x7f;
		})
		.join("")
		.trim()
		.toUpperCase();
}

/**
 * Bộ lọc đọc trùng: trả `true` khi mã nên được xử lý. Cùng mã trong `windowMs` kể từ lần đọc gần
 * nhất → `false` (giữ camera chĩa vào nhãn không tính thêm); mã khác → luôn nhận.
 */
export function createScanDeduper(windowMs = SCAN_DEDUPE_MS) {
	let last: { code: string; at: number } | null = null;
	return (code: string, now: number) => {
		if (!code) return false;
		if (last && last.code === code && now - last.at < windowMs) {
			// Vẫn đang chĩa vào nhãn: kéo dài cửa sổ để không nhận lại khi chưa rời nhãn
			last.at = now;
			return false;
		}
		last = { code, at: now };
		return true;
	};
}
