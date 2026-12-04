import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type {
	CostAdjustmentListQuery,
	UninvoicedQuery,
	VendorInvoiceListQuery,
} from "#/api/vendor-invoice-api";

export const viKeys = {
	all: ["vendor-invoices"] as const,
	lists: () => [...viKeys.all, "list"] as const,
	list: (query: VendorInvoiceListQuery) => [...viKeys.lists(), query] as const,
	detail: (id: string) => [...viKeys.all, "detail", id] as const,
	match: (id: string) => [...viKeys.detail(id), "match"] as const,
	/** Hàng đã về chưa có hoá đơn (đổi khi hoá đơn gửi / duyệt / huỷ) */
	uninvoiced: () => [...viKeys.all, "uninvoiced"] as const,
};

export const costAdjKeys = {
	all: ["cost-adjustments"] as const,
	lists: () => [...costAdjKeys.all, "list"] as const,
	list: (query: CostAdjustmentListQuery) =>
		[...costAdjKeys.lists(), query] as const,
	detail: (id: string) => [...costAdjKeys.all, "detail", id] as const,
};

export const viListQueryOptions = (query: VendorInvoiceListQuery) =>
	queryOptions({
		queryKey: viKeys.list(query),
		queryFn: async () => (await globalServices.vendorInvoice.list(query)).data,
		placeholderData: keepPreviousData,
	});

export const viDetailQueryOptions = (id: string) =>
	queryOptions({
		queryKey: viKeys.detail(id),
		queryFn: async () => (await globalServices.vendorInvoice.get(id)).data,
	});

/** `version` (vd `updated_at` của hoá đơn): hoá đơn đổi → đối chiếu lại */
export const viMatchQueryOptions = (id: string, version?: string) =>
	queryOptions({
		queryKey: [...viKeys.match(id), version] as const,
		queryFn: async () => (await globalServices.vendorInvoice.match(id)).data,
	});

export const uninvoicedQueryOptions = (query: UninvoicedQuery) =>
	queryOptions({
		queryKey: [...viKeys.uninvoiced(), query] as const,
		queryFn: async () =>
			(await globalServices.vendorInvoice.uninvoiced(query)).data,
		placeholderData: keepPreviousData,
	});

export const costAdjListQueryOptions = (query: CostAdjustmentListQuery) =>
	queryOptions({
		queryKey: costAdjKeys.list(query),
		queryFn: async () => (await globalServices.costAdjustment.list(query)).data,
		placeholderData: keepPreviousData,
	});

export const costAdjDetailQueryOptions = (id: string) =>
	queryOptions({
		queryKey: costAdjKeys.detail(id),
		queryFn: async () => (await globalServices.costAdjustment.get(id)).data,
	});
