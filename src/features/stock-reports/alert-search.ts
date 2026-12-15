import * as z from "zod";
import type {
	ExpiringAlertQuery,
	LowStockAlertQuery,
	RetestAlertQuery,
} from "#/api/stock-api";
import { ITEM_TYPES } from "#/features/items/constants";
import { LOT_STATUSES } from "#/features/stock-docs/constants";
import { enumSearch, idSearchSchema, toBoolFilter } from "#/lib/list-search";

export const ALERT_TABS = ["expiring", "retest", "low-stock"] as const;
export type AlertTab = (typeof ALERT_TABS)[number];

export const alertSearchSchema = z.object({
	tab: z.enum(ALERT_TABS).optional().catch(undefined),
	page: z.number().int().min(1).max(10_000).optional().catch(undefined),
	page_size: z.number().int().min(1).max(100).optional().catch(undefined),
	within_days: z.number().int().min(0).max(3650).optional().catch(undefined),
	location_id: idSearchSchema,
	item_id: idSearchSchema,
	item_type: enumSearch(ITEM_TYPES),
	status: enumSearch(LOT_STATUSES),
	expired: z.enum(["true", "false"]).optional().catch(undefined),
});
export type AlertSearch = z.infer<typeof alertSearchSchema>;

export const toExpiringQuery = ({
	tab: _,
	expired,
	...rest
}: AlertSearch): ExpiringAlertQuery => ({
	...rest,
	expired: toBoolFilter(expired),
});

export const toRetestQuery = ({
	page,
	page_size,
	within_days,
	location_id,
	item_type,
	item_id,
}: AlertSearch): RetestAlertQuery => ({
	page,
	page_size,
	within_days,
	location_id,
	item_type,
	item_id,
});

export const toLowStockQuery = ({
	page,
	page_size,
	location_id,
	item_type,
}: AlertSearch): LowStockAlertQuery => ({
	page,
	page_size,
	location_id,
	item_type,
});

export type AlertTabProps = {
	search: AlertSearch;
	onFilter: (patch: Partial<AlertSearch>) => void;
	onSearch: (patch: Partial<AlertSearch>) => void;
};
