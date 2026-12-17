import * as z from "zod";
import {
	boolFilterSchema,
	enumSearch,
	idSearchSchema,
	listSearchSchema,
} from "#/lib/list-search";

const dateSchema = z.iso.date().optional().catch(undefined);

export const payableSearchSchema = listSearchSchema.extend({
	view: enumSearch(["invoices"]),
	as_of: dateSchema,
	vendor_id: idSearchSchema,
	currency: enumSearch(["VND", "USD"]),
	overdue: boolFilterSchema,
	due_to: dateSchema,
});

export type PayableSearch = z.infer<typeof payableSearchSchema>;

export type PayableTabProps = {
	search: PayableSearch;
	setSearch: (patch: Partial<PayableSearch>) => void;
	setFilter: (patch: Partial<PayableSearch>) => void;
};
