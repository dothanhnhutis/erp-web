import * as z from "zod";
import type { ReceivableInvoiceQuery } from "#/api/receivable-api";
import {
	boolFilterSchema,
	enumSearch,
	idSearchSchema,
	listSearchSchema,
	toBoolFilter,
} from "#/lib/list-search";

const dateSchema = z.iso.date().optional().catch(undefined);

export const receivableSearchSchema = listSearchSchema.extend({
	view: enumSearch(["invoices"]),
	as_of: dateSchema,
	customer_id: idSearchSchema,
	kind: enumSearch(["INVOICE", "OPENING"]),
	currency: enumSearch(["VND", "USD"]),
	overdue: boolFilterSchema,
	due_to: dateSchema,
});

export type ReceivableSearch = z.infer<typeof receivableSearchSchema>;

export const summaryQuery = ({ as_of, q }: ReceivableSearch) => ({ as_of, q });

export const invoicesQuery = ({
	view: _,
	overdue,
	...rest
}: ReceivableSearch): ReceivableInvoiceQuery => ({
	...rest,
	overdue: toBoolFilter(overdue),
});

export type ReceivableTabProps = {
	search: ReceivableSearch;
	setSearch: (patch: Partial<ReceivableSearch>) => void;
	setFilter: (patch: Partial<ReceivableSearch>) => void;
};
