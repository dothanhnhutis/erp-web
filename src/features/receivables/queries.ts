import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import type { StatementQuery } from "#/api/customer-api";
import globalServices from "#/api/global";
import type {
	ReceivableInvoiceQuery,
	ReceivableSummaryQuery,
} from "#/api/receivable-api";
import type { Currency } from "#/api/types";
import { customerKeys } from "#/features/customers/queries";
import { MAX_OPEN_INVOICES } from "#/features/vendor-payments/constants";

export const receivableKeys = {
	all: ["receivables"] as const,
	summary: (query: ReceivableSummaryQuery) =>
		[...receivableKeys.all, "summary", query] as const,
	invoices: (query: ReceivableInvoiceQuery) =>
		[...receivableKeys.all, "invoices", query] as const,
	statement: (customerId: string, query: StatementQuery) =>
		[...customerKeys.detail(customerId), "statement", query] as const,
};

export const receivableSummaryQueryOptions = (query: ReceivableSummaryQuery) =>
	queryOptions({
		queryKey: receivableKeys.summary(query),
		queryFn: async () => (await globalServices.receivable.summary(query)).data,
		placeholderData: keepPreviousData,
	});

export const receivableInvoicesQueryOptions = (query: ReceivableInvoiceQuery) =>
	queryOptions({
		queryKey: receivableKeys.invoices(query),
		queryFn: async () => (await globalServices.receivable.invoices(query)).data,
		placeholderData: keepPreviousData,
	});

export const openReceivablesQueryOptions = (
	customerId: string,
	currency: Currency | undefined,
) => {
	const query = {
		customer_id: customerId,
		currency,
		page_size: MAX_OPEN_INVOICES,
	};
	return queryOptions({
		queryKey: receivableKeys.invoices(query),
		queryFn: async () => (await globalServices.receivable.invoices(query)).data,
	});
};

export const statementQueryOptions = (
	customerId: string,
	query: StatementQuery,
) =>
	queryOptions({
		queryKey: receivableKeys.statement(customerId, query),
		queryFn: async () =>
			(await globalServices.customer.statement(customerId, query)).data,
		placeholderData: keepPreviousData,
	});
