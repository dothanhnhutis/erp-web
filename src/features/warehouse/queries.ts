import { keepPreviousData, queryOptions } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type {
	BinListQuery,
	LocationListQuery,
	ZoneListQuery,
} from "#/api/warehouse-api";

export const warehouseKeys = {
	all: ["warehouse"] as const,
	locations: () => [...warehouseKeys.all, "locations"] as const,
	locationList: (query: LocationListQuery) =>
		[...warehouseKeys.locations(), "list", query] as const,
	location: (id: string) =>
		[...warehouseKeys.locations(), "detail", id] as const,
	zones: () => [...warehouseKeys.all, "zones"] as const,
	zoneList: (query: ZoneListQuery) =>
		[...warehouseKeys.zones(), "list", query] as const,
	zone: (id: string) => [...warehouseKeys.zones(), "detail", id] as const,
	bins: () => [...warehouseKeys.all, "bins"] as const,
	binList: (query: BinListQuery) =>
		[...warehouseKeys.bins(), "list", query] as const,
	bin: (id: string) => [...warehouseKeys.bins(), "detail", id] as const,
};

export const locationsListQueryOptions = (query: LocationListQuery) =>
	queryOptions({
		queryKey: warehouseKeys.locationList(query),
		queryFn: async () =>
			(await globalServices.warehouse.listLocations(query)).data,
		placeholderData: keepPreviousData,
	});

export const locationQueryOptions = (id: string) =>
	queryOptions({
		queryKey: warehouseKeys.location(id),
		queryFn: async () => (await globalServices.warehouse.getLocation(id)).data,
	});

export const zonesListQueryOptions = (query: ZoneListQuery) =>
	queryOptions({
		queryKey: warehouseKeys.zoneList(query),
		queryFn: async () => (await globalServices.warehouse.listZones(query)).data,
		placeholderData: keepPreviousData,
	});

export const zoneQueryOptions = (id: string) =>
	queryOptions({
		queryKey: warehouseKeys.zone(id),
		queryFn: async () => (await globalServices.warehouse.getZone(id)).data,
	});

export const binsListQueryOptions = (query: BinListQuery) =>
	queryOptions({
		queryKey: warehouseKeys.binList(query),
		queryFn: async () => (await globalServices.warehouse.listBins(query)).data,
		placeholderData: keepPreviousData,
	});

export const binQueryOptions = (id: string) =>
	queryOptions({
		queryKey: warehouseKeys.bin(id),
		queryFn: async () => (await globalServices.warehouse.getBin(id)).data,
	});
