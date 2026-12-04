import type { MovementType } from "#/api/stock-types";
import type { SelectOption } from "#/components/common/form-fields";
import type { StatusMap } from "#/components/common/status-badge";
import { todayVN } from "#/lib/format";

/** Dùng cho `z.enum` của bộ lọc trên URL */
export const MOVEMENT_TYPES = [
	"OPENING",
	"RECEIPT",
	"TRANSFER_OUT",
	"TRANSFER_IN",
	"ISSUE",
	"RETURN_OUT",
	"SCRAP",
	"ADJUSTMENT",
	"PRODUCTION_IN",
	"PRODUCTION_RETURN",
	"COST_ADJUSTMENT",
] as const satisfies readonly MovementType[];

export const movementTypeMap: StatusMap<MovementType> = {
	OPENING: { label: "Tồn đầu kỳ", tone: "neutral" },
	RECEIPT: { label: "Nhập kho", tone: "success" },
	TRANSFER_OUT: { label: "Chuyển đi", tone: "info" },
	TRANSFER_IN: { label: "Chuyển đến", tone: "info" },
	ISSUE: { label: "Xuất kho", tone: "warning" },
	RETURN_OUT: { label: "Trả NCC", tone: "warning" },
	SCRAP: { label: "Huỷ hàng", tone: "danger" },
	ADJUSTMENT: { label: "Điều chỉnh", tone: "neutral" },
	PRODUCTION_IN: { label: "Nhập sản xuất", tone: "success" },
	PRODUCTION_RETURN: { label: "Trả vật tư", tone: "success" },
	COST_ADJUSTMENT: { label: "Điều chỉnh giá vốn", tone: "neutral" },
};

export const movementTypeOptions: SelectOption<MovementType>[] = (
	Object.keys(movementTypeMap) as MovementType[]
).map((value) => ({ value, label: movementTypeMap[value].label }));

// ----------------------------------------------------------------------------
// Khoảng ngày báo cáo (`YYYY-MM-DD`, giờ Việt Nam)
// ----------------------------------------------------------------------------

export type DateRange = { from: string; to: string };

const pad = (n: number) => String(n).padStart(2, "0");
const ymd = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;
/** Ngày cuối tháng (`month` 1–12) */
const lastDay = (y: number, m: number) => new Date(y, m, 0).getDate();

/** Từ đầu tháng đến hôm nay */
export function thisMonthRange(): DateRange {
	const today = todayVN();
	return { from: `${today.slice(0, 8)}01`, to: today };
}

export function lastMonthRange(): DateRange {
	const [y, m] = todayVN().split("-").map(Number);
	const py = m === 1 ? y - 1 : y;
	const pm = m === 1 ? 12 : m - 1;
	return { from: ymd(py, pm, 1), to: ymd(py, pm, lastDay(py, pm)) };
}

/** Từ đầu quý đến hôm nay */
export function thisQuarterRange(): DateRange {
	const today = todayVN();
	const [y, m] = today.split("-").map(Number);
	const qm = Math.floor((m - 1) / 3) * 3 + 1;
	return { from: ymd(y, qm, 1), to: today };
}

/** Từ đầu năm đến hôm nay */
export function thisYearRange(): DateRange {
	const today = todayVN();
	return { from: `${today.slice(0, 4)}-01-01`, to: today };
}

/** Tháng `YYYY-MM` → khoảng ngày cả tháng */
export function monthRange(period: string): DateRange {
	const [y, m] = period.split("-").map(Number);
	return { from: ymd(y, m, 1), to: ymd(y, m, lastDay(y, m)) };
}

export const rangePresets = [
	{ label: "Tháng này", range: thisMonthRange },
	{ label: "Tháng trước", range: lastMonthRange },
	{ label: "Quý này", range: thisQuarterRange },
	{ label: "Năm nay", range: thisYearRange },
] as const;
