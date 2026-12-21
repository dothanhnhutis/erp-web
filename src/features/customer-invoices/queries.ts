import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import type { CustomerInvoiceListQuery } from "#/api/customer-invoice-api";
import globalServices from "#/api/global";

export const ciKeys = {
	all: ["customer-invoices"] as const,
	lists: () => [...ciKeys.all, "list"] as const,
	list: (query: CustomerInvoiceListQuery) =>
		[...ciKeys.lists(), query] as const,
	detail: (id: string) => [...ciKeys.all, "detail", id] as const,
	invoiceable: () => [...ciKeys.all, "invoiceable"] as const,
	creditable: (invoiceId: string) =>
		[...ciKeys.all, "creditable", invoiceId] as const,
};

export const ciListQueryOptions = (query: CustomerInvoiceListQuery) =>
	queryOptions({
		queryKey: ciKeys.list(query),
		queryFn: async () =>
			(await globalServices.customerInvoice.list(query)).data,
		placeholderData: keepPreviousData,
	});

export const ciDetailQueryOptions = (id: string) =>
	queryOptions({
		queryKey: ciKeys.detail(id),
		queryFn: async () => (await globalServices.customerInvoice.get(id)).data,
	});

export const invoiceableQueryOptions = (customerId: string, q?: string) =>
	queryOptions({
		queryKey: [...ciKeys.invoiceable(), customerId, q ?? ""] as const,
		queryFn: () =>
			globalServices.customerInvoice.invoiceable({
				customer_id: customerId || undefined,
				q: q || undefined,
			}),
	});

export const creditableQueryOptions = (invoiceId: string) =>
	queryOptions({
		queryKey: ciKeys.creditable(invoiceId),
		queryFn: () => globalServices.customerInvoice.creditable(invoiceId),
	});
