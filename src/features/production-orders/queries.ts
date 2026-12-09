import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type { ProductionOrderListQuery } from "#/api/production-order-api";

export const productionOrderKeys = {
	all: ["production-orders"] as const,
	lists: () => [...productionOrderKeys.all, "list"] as const,
	list: (query: ProductionOrderListQuery) =>
		[...productionOrderKeys.lists(), query] as const,
	detail: (id: string) => [...productionOrderKeys.all, "detail", id] as const,
	materials: (id: string) =>
		[...productionOrderKeys.detail(id), "materials"] as const,
	completionDefaults: (id: string, mfgDate: string) =>
		[
			...productionOrderKeys.detail(id),
			"completion-defaults",
			mfgDate,
		] as const,
};

export const productionOrderListQueryOptions = (
	query: ProductionOrderListQuery,
) =>
	queryOptions({
		queryKey: productionOrderKeys.list(query),
		queryFn: async () =>
			(await globalServices.productionOrder.list(query)).data,
		placeholderData: keepPreviousData,
	});

export const productionOrderDetailQueryOptions = (id: string) =>
	queryOptions({
		queryKey: productionOrderKeys.detail(id),
		queryFn: async () => (await globalServices.productionOrder.get(id)).data,
	});

/** Thiếu hụt nguyên vật liệu theo hàng (tính lại mỗi lần mở) */
export const orderMaterialsQueryOptions = (id: string) =>
	queryOptions({
		queryKey: productionOrderKeys.materials(id),
		queryFn: async () =>
			(await globalServices.productionOrder.materials(id)).data,
	});

/** HSD tính sẵn theo NSX + hạn dùng của hàng / HSD bán thành phẩm (hộp thoại hoàn thành) */
export const completionDefaultsQueryOptions = (id: string, mfgDate: string) =>
	queryOptions({
		queryKey: productionOrderKeys.completionDefaults(id, mfgDate),
		queryFn: async () =>
			(await globalServices.productionOrder.completionDefaults(id, mfgDate))
				.data,
		placeholderData: keepPreviousData,
	});
