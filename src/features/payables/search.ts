import * as z from "zod";
import type { PayableInvoiceQuery } from "#/api/payable-api";
import {
	boolFilterSchema,
	enumSearch,
	idSearchSchema,
	listSearchSchema,
	toBoolFilter,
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

export const summaryQuery = ({ as_of, q }: PayableSearch) => ({ as_of, q });

export const invoicesQuery = ({
	view: _,
	overdue,
	...rest
}: PayableSearch): PayableInvoiceQuery => ({
	...rest,
	overdue: toBoolFilter(overdue),
});

export type PayableTabProps = {
	search: PayableSearch;
	setSearch: (patch: Partial<PayableSearch>) => void;
	setFilter: (patch: Partial<PayableSearch>) => void;
};
