import type { FetchAPI } from "./api";
import type { Page, PageQuery } from "./types";

export type ZoneType =
	| "RAW_MATERIAL"
	| "PACKAGING"
	| "FINISHED_GOOD"
	| "SEMI_FINISHED"
	| "SOLVENT";

export type BinType = "TEMPORARY" | "PRESERVATION" | "DISPOSAL" | "RETURNS";

/** Cấp cha (kho / khu vực) kèm trong khu vực / vị trí */
export type WarehouseParent = {
	id: string;
	code: string;
	name: string;
	is_active: boolean;
};

export type Location = {
	id: string;
	code: string;
	name: string;
	address: string | null;
	is_active: boolean;
	/** Kho không có cấp trên → bằng `is_active` */
	is_usable: boolean;
	zone_count: number;
	bin_count: number;
	created_at: string;
	updated_at: string;
};

export type Zone = {
	id: string;
	location: WarehouseParent;
	code: string;
	name: string;
	zone_type: ZoneType;
	is_active: boolean;
	/** Khu vực và kho đều đang bật */
	is_usable: boolean;
	bin_count: number;
	created_at: string;
	updated_at: string;
};

export type Bin = {
	id: string;
	location: WarehouseParent;
	zone: WarehouseParent;
	code: string;
	name: string;
	bin_type: BinType;
	is_active: boolean;
	/** Vị trí, khu vực và kho đều đang bật */
	is_usable: boolean;
	created_at: string;
	updated_at: string;
};

type ActiveFilter = { is_active?: boolean; usable?: boolean };

/** Sort: `code` | `name` | `created_at` | `updated_at` | `zone_count` */
export type LocationListQuery = PageQuery & ActiveFilter;
/** Sort: `code` | `name` | `zone_type` | `location_code` | `created_at` | `updated_at` | `bin_count` */
export type ZoneListQuery = PageQuery &
	ActiveFilter & { location_id?: string; zone_type?: ZoneType };
/** Sort: `code` | `name` | `bin_type` | `zone_code` | `location_code` | `created_at` | `updated_at` */
export type BinListQuery = PageQuery &
	ActiveFilter & {
		location_id?: string;
		zone_id?: string;
		bin_type?: BinType;
	};

export type CreateLocationInput = {
	code: string;
	name: string;
	address?: string;
};
/** `address: ""` = xoá địa chỉ */
export type UpdateLocationInput = Partial<CreateLocationInput> & {
	is_active?: boolean;
};

export type CreateZoneInput = {
	location_id: string;
	code: string;
	name: string;
	zone_type: ZoneType;
};
/** Không chuyển được sang kho khác */
export type UpdateZoneInput = Partial<Omit<CreateZoneInput, "location_id">> & {
	is_active?: boolean;
};

export type CreateBinInput = {
	zone_id: string;
	code: string;
	name: string;
	bin_type: BinType;
};
/** Không chuyển được sang khu vực khác */
export type UpdateBinInput = Partial<Omit<CreateBinInput, "zone_id">> & {
	is_active?: boolean;
};

/**
 * `/warehouse` (WAREHOUSE_*): kho → khu vực → vị trí.
 * Xoá bị 409 nếu còn cấp con hoặc đã được dùng (khi đó hãy tắt).
 */
export class WarehouseApi {
	constructor(private readonly http: FetchAPI) {}

	listLocations(query: LocationListQuery) {
		return this.http.get<Page<Location>>("/locations", { params: query });
	}
	getLocation(id: string) {
		return this.http.get<Location>(`/locations/${id}`);
	}
	createLocation(input: CreateLocationInput) {
		return this.http.post<Location>("/locations", input);
	}
	updateLocation(id: string, input: UpdateLocationInput) {
		return this.http.patch<Location>(`/locations/${id}`, input);
	}
	removeLocation(id: string) {
		return this.http.delete<void>(`/locations/${id}`);
	}

	listZones(query: ZoneListQuery) {
		return this.http.get<Page<Zone>>("/zones", { params: query });
	}
	getZone(id: string) {
		return this.http.get<Zone>(`/zones/${id}`);
	}
	createZone(input: CreateZoneInput) {
		return this.http.post<Zone>("/zones", input);
	}
	updateZone(id: string, input: UpdateZoneInput) {
		return this.http.patch<Zone>(`/zones/${id}`, input);
	}
	removeZone(id: string) {
		return this.http.delete<void>(`/zones/${id}`);
	}

	listBins(query: BinListQuery) {
		return this.http.get<Page<Bin>>("/bins", { params: query });
	}
	getBin(id: string) {
		return this.http.get<Bin>(`/bins/${id}`);
	}
	createBin(input: CreateBinInput) {
		return this.http.post<Bin>("/bins", input);
	}
	updateBin(id: string, input: UpdateBinInput) {
		return this.http.patch<Bin>(`/bins/${id}`, input);
	}
	removeBin(id: string) {
		return this.http.delete<void>(`/bins/${id}`);
	}
}
