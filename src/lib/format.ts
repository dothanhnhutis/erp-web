// Định dạng hiển thị theo tiếng Việt.

const dateTimeFormat = new Intl.DateTimeFormat("vi-VN", {
	dateStyle: "short",
	timeStyle: "short",
});

const dateFormat = new Intl.DateTimeFormat("vi-VN", { dateStyle: "short" });

const relativeFormat = new Intl.RelativeTimeFormat("vi-VN", {
	numeric: "auto",
});

function toDate(value: string | Date | null | undefined): Date | null {
	if (!value) return null;
	const date = value instanceof Date ? value : new Date(value);
	return Number.isNaN(date.getTime()) ? null : date;
}

/** `03/12/2026, 14:05` */
/** Tên hiển thị của người dùng (tên, không có thì email); `null` → "—" */
export function userName(
	user: { username: string | null; email: string } | null | undefined,
) {
	return user ? (user.username ?? user.email) : "—";
}

export function formatDateTime(value: string | Date | null | undefined) {
	const date = toDate(value);
	return date ? dateTimeFormat.format(date) : "—";
}

/** `03/12/2026` */
export function formatDate(value: string | Date | null | undefined) {
	const date = toDate(value);
	return date ? dateFormat.format(date) : "—";
}

const RELATIVE_UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
	["year", 365 * 24 * 3600],
	["month", 30 * 24 * 3600],
	["day", 24 * 3600],
	["hour", 3600],
	["minute", 60],
];

/** `5 phút trước`, `hôm qua`, `sau 3 ngày`... */
export function formatRelativeTime(
	value: string | Date | null | undefined,
	now: Date = new Date(),
) {
	const date = toDate(value);
	if (!date) return "—";
	const diffSeconds = (date.getTime() - now.getTime()) / 1000;
	for (const [unit, seconds] of RELATIVE_UNITS) {
		if (Math.abs(diffSeconds) >= seconds) {
			return relativeFormat.format(Math.round(diffSeconds / seconds), unit);
		}
	}
	return "vừa xong";
}

/** Mô tả ngắn gọn trình duyệt + hệ điều hành từ user agent, vd `Chrome trên Windows` */
export function describeUserAgent(ua: string | null | undefined): string {
	if (!ua) return "Không rõ thiết bị";
	const browser = /Edg\//.test(ua)
		? "Edge"
		: /OPR\//.test(ua)
			? "Opera"
			: /Firefox\//.test(ua)
				? "Firefox"
				: /Chrome\//.test(ua)
					? "Chrome"
					: /Safari\//.test(ua)
						? "Safari"
						: undefined;
	const os = /Windows/.test(ua)
		? "Windows"
		: /Android/.test(ua)
			? "Android"
			: /iPhone|iPad|iPod/.test(ua)
				? "iOS"
				: /Mac OS X/.test(ua)
					? "macOS"
					: /Linux/.test(ua)
						? "Linux"
						: undefined;
	if (browser && os) return `${browser} trên ${os}`;
	return browser ?? os ?? ua.slice(0, 60);
}

const numberFormat = new Intl.NumberFormat("vi-VN", {
	maximumFractionDigits: 6,
});

/**
 * Số thập phân dạng chuỗi của BE (`"1250000.5"`) → `1.250.000,5`.
 * Truyền chuỗi thẳng cho Intl để không mất chính xác với số lớn.
 */
export function formatNumber(value: string | number | null | undefined) {
	if (value == null || value === "") return "—";
	return numberFormat.format(value as unknown as number);
}

/** `1.5 MB` */
export function formatFileSize(bytes: number) {
	if (bytes < 1024) return `${bytes} B`;
	const units = ["KB", "MB", "GB"];
	let size = bytes / 1024;
	let unit = 0;
	while (size >= 1024 && unit < units.length - 1) {
		size /= 1024;
		unit++;
	}
	return `${size.toLocaleString("vi-VN", { maximumFractionDigits: 1 })} ${units[unit]}`;
}

const moneyFormats = new Map<string, Intl.NumberFormat>();

/**
 * Tiền dạng chuỗi của BE theo loại tiền: `1.250.000 ₫`, `1.250,50 US$`.
 * Tối đa 2 chữ số thập phân (cột tiền NUMERIC(15, 2)).
 */
export function formatMoney(
	value: string | number | null | undefined,
	currency = "VND",
) {
	if (value == null || value === "") return "—";
	let format = moneyFormats.get(currency);
	if (!format) {
		format = new Intl.NumberFormat("vi-VN", {
			style: "currency",
			currency,
			minimumFractionDigits: 0,
			maximumFractionDigits: 2,
		});
		moneyFormats.set(currency, format);
	}
	return format.format(value as unknown as number);
}

const priceFormats = new Map<string, Intl.NumberFormat>();

/**
 * Đơn giá: nhiều số lẻ hơn tiền (đơn giá mua NUMERIC(15, 4); giá vốn VND / đơn vị cơ sở
 * NUMERIC(18, 6)) — vd `0,0185 US$`, không làm tròn thành `0,02 US$`.
 * `maxDigits`: 4 cho đơn giá mua (mặc định), 6 cho giá vốn VND.
 */
export function formatPrice(
	value: string | number | null | undefined,
	currency = "VND",
	maxDigits = 4,
) {
	if (value == null || value === "") return "—";
	const key = `${currency}:${maxDigits}`;
	let format = priceFormats.get(key);
	if (!format) {
		format = new Intl.NumberFormat("vi-VN", {
			style: "currency",
			currency,
			minimumFractionDigits: 0,
			maximumFractionDigits: maxDigits,
		});
		priceFormats.set(key, format);
	}
	return format.format(value as unknown as number);
}

/** Giá vốn VND / đơn vị cơ sở (tối đa 6 số lẻ) */
export const formatUnitCost = (value: string | number | null | undefined) =>
	formatPrice(value, "VND", 6);

/** Hôm nay theo giờ Việt Nam, dạng `YYYY-MM-DD` (giá trị mặc định của ô ngày) */
export function todayVN() {
	return new Intl.DateTimeFormat("en-CA", {
		timeZone: "Asia/Ho_Chi_Minh",
	}).format(new Date());
}

/** ISO datetime → giá trị `<input type="datetime-local">` theo giờ máy (`YYYY-MM-DDTHH:mm`) */
export function toDateTimeLocal(value: string | null | undefined) {
	if (!value) return "";
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return "";
	const pad = (n: number) => String(n).padStart(2, "0");
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Giá trị `datetime-local` (giờ máy) → ISO UTC cho BE; rỗng → undefined */
export function fromDateTimeLocal(value: string) {
	if (!value) return undefined;
	const date = new Date(value);
	return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}
