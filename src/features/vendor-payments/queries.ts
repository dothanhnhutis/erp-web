import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type {
	PayableInvoiceQuery,
	PayableSummaryQuery,
} from "#/api/payable-api";
import type { Currency } from "#/api/types";
import type { VendorPaymentListQuery } from "#/api/vendor-payment-api";
import { MAX_OPEN_INVOICES } from "./constants";

export const vpKeys = {
	all: ["vendor-payments"] as const,
	lists: () => [...vpKeys.all, "list"] as const,
	list: (query: VendorPaymentListQuery) => [...vpKeys.lists(), query] as const,
	detail: (id: string) => [...vpKeys.all, "detail", id] as const,
	forInvoice: (invoiceId: string) =>
		[...vpKeys.all, "invoice", invoiceId] as const,
};

export const payableKeys = {
	all: ["payables"] as const,
	summary: (query: PayableSummaryQuery) =>
		[...payableKeys.all, "summary", query] as const,
	invoices: (query: PayableInvoiceQuery) =>
		[...payableKeys.all, "invoices", query] as const,
};

export const vpListQueryOptions = (query: VendorPaymentListQuery) =>
	queryOptions({
		queryKey: vpKeys.list(query),
		queryFn: async () => (await globalServices.vendorPayment.list(query)).data,
		placeholderData: keepPreviousData,
	});

export const vpDetailQueryOptions = (id: string) =>
	queryOptions({
		queryKey: vpKeys.detail(id),
		queryFn: async () => (await globalServices.vendorPayment.get(id)).data,
	});

export const invoicePaymentsQueryOptions = (invoiceId: string) =>
	queryOptions({
		queryKey: vpKeys.forInvoice(invoiceId),
		queryFn: async () =>
			(await globalServices.vendorPayment.forInvoice(invoiceId)).data,
	});

export const payableSummaryQueryOptions = (query: PayableSummaryQuery) =>
	queryOptions({
		queryKey: payableKeys.summary(query),
		queryFn: async () => (await globalServices.payable.summary(query)).data,
		placeholderData: keepPreviousData,
	});

export const payableInvoicesQueryOptions = (query: PayableInvoiceQuery) =>
	queryOptions({
		queryKey: payableKeys.invoices(query),
		queryFn: async () => (await globalServices.payable.invoices(query)).data,
		placeholderData: keepPreviousData,
	});

export const openInvoicesQueryOptions = (
	vendorId: string,
	currency: Currency | undefined,
) =>
	queryOptions({
		queryKey: payableKeys.invoices({
			vendor_id: vendorId,
			currency,
			page_size: MAX_OPEN_INVOICES,
		}),
		queryFn: async () =>
			(
				await globalServices.payable.invoices({
					vendor_id: vendorId,
					currency,
					page_size: MAX_OPEN_INVOICES,
				})
			).data,
	});
