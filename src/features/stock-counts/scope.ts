import type { StockCount } from "#/api/stock-count-api";

export const countScope = (c: Pick<StockCount, "location" | "zone" | "bin">) =>
	[c.location.code, c.zone?.code, c.bin?.code].filter(Boolean).join("/");
