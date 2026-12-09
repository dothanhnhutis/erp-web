/**
 * Bộ đọc mã vạch cho camera: nhãn in Code128 + QR (xem `features/labels`).
 * Trình duyệt có sẵn `BarcodeDetector` (Chrome Android, macOS…) và đọc được cả hai định dạng →
 * dùng bản gốc; còn lại (Safari iOS / iPad, Firefox, Chrome Windows…) → polyfill ZXing (wasm).
 * Thư viện + file .wasm (~1 MB, tự phục vụ, không lấy từ CDN) chỉ tải khi mở camera lần đầu.
 */

export const SCAN_FORMATS = ["code_128", "qr_code"] as const;

export type DetectedCode = { rawValue: string; format: string };

export type CodeDetector = {
	detect: (source: HTMLVideoElement) => Promise<DetectedCode[]>;
};

type NativeDetectorCtor = {
	new (options: { formats: string[] }): CodeDetector;
	getSupportedFormats: () => Promise<string[]>;
};

let loading: Promise<CodeDetector> | null = null;

async function nativeDetector(): Promise<CodeDetector | null> {
	const Native = (globalThis as { BarcodeDetector?: NativeDetectorCtor })
		.BarcodeDetector;
	if (!Native) return null;
	try {
		const supported = await Native.getSupportedFormats();
		if (!SCAN_FORMATS.every((f) => supported.includes(f))) return null;
		return new Native({ formats: [...SCAN_FORMATS] });
	} catch {
		return null;
	}
}

async function polyfillDetector(): Promise<CodeDetector> {
	const [{ BarcodeDetector, prepareZXingModule }, { default: wasmUrl }] =
		await Promise.all([
			import("barcode-detector/ponyfill"),
			import("zxing-wasm/reader/zxing_reader.wasm?url"),
		]);
	// Tải + khởi tạo wasm ngay để lỗi mạng hiện lúc mở camera, không phải lúc quét
	await prepareZXingModule({
		overrides: {
			locateFile: (path: string, prefix: string) =>
				path.endsWith(".wasm") ? wasmUrl : prefix + path,
		},
		fireImmediately: true,
	});
	return new BarcodeDetector({ formats: [...SCAN_FORMATS] });
}

/** Tạo (một lần) bộ đọc mã; lỗi tải → lần sau thử lại */
export function loadDetector(): Promise<CodeDetector> {
	loading ??= (async () =>
		(await nativeDetector()) ?? (await polyfillDetector()))().catch(
		(error: unknown) => {
			loading = null;
			throw error;
		},
	);
	return loading;
}
