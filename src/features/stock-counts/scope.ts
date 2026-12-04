import type { StockCount } from "#/api/stock-count-api";

/** Phạm vi kiểm kê `KHO/KHU/VỊ TRÍ` (bỏ phần trống) */
export const countScope = (c: Pick<StockCount, "location" | "zone" | "bin">) =>
	[c.location.code, c.zone?.code, c.bin?.code].filter(Boolean).join("/");
