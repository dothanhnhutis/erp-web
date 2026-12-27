import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import type {
	EquipmentListQuery,
	EquipmentLogListQuery,
} from "#/api/equipment-api";
import globalServices from "#/api/global";
import { docKeys } from "#/features/quality/queries";

export const equipmentKeys = {
	...docKeys("equipment"),
	logs: (id: string) => ["equipment", "logs", id] as const,
};

export const equipmentListQueryOptions = (query: EquipmentListQuery) =>
	queryOptions({
		queryKey: equipmentKeys.list(query),
		queryFn: async () => (await globalServices.equipment.list(query)).data,
		placeholderData: keepPreviousData,
	});

export const equipmentQueryOptions = (id: string) =>
	queryOptions({
		queryKey: equipmentKeys.detail(id),
		queryFn: async () => (await globalServices.equipment.get(id)).data,
	});

export const equipmentLogsQueryOptions = (
	id: string,
	query: EquipmentLogListQuery,
) =>
	queryOptions({
		queryKey: [...equipmentKeys.logs(id), query],
		queryFn: async () => (await globalServices.equipment.logs(id, query)).data,
		placeholderData: keepPreviousData,
	});
