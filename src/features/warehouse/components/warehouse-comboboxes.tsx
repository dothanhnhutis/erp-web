import { useQuery } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type { ItemType } from "#/api/vendor-api";
import type { Bin, BinType, Location, Zone } from "#/api/warehouse-api";
import {
	CodeNameItem,
	EntityCombobox,
	type EntityComboboxProps,
} from "#/components/common/entity-combobox";
import { Badge } from "#/components/ui/badge";
import { binTypeLabels } from "../constants";
import { warehouseKeys } from "../queries";

type PickerProps<T> = Pick<
	EntityComboboxProps<T>,
	| "value"
	| "onChange"
	| "placeholder"
	| "disabled"
	| "clearable"
	| "id"
	| "invalid"
	| "className"
> & {
	/** Chỉ hiện bản ghi đang dùng được (bản thân và cấp trên đều bật) */
	usableOnly?: boolean;
};

const codeName = (x: { code: string; name: string }) => `${x.code} — ${x.name}`;

export function LocationCombobox({
	usableOnly,
	placeholder = "Chọn kho...",
	...props
}: PickerProps<Location>) {
	return (
		<EntityCombobox<Location>
			{...props}
			placeholder={placeholder}
			queryKey={[...warehouseKeys.locations(), "picker", { usableOnly }]}
			queryFn={async (q) =>
				(
					await globalServices.warehouse.listLocations({
						q: q || undefined,
						usable: usableOnly || undefined,
						page_size: 20,
					})
				).data.items
			}
			getId={(x) => x.id}
			getLabel={codeName}
			renderItem={(x) => (
				<CodeNameItem code={x.code} name={x.name} inactive={!x.is_usable} />
			)}
		/>
	);
}

export function ZoneCombobox({
	usableOnly,
	locationId,
	placeholder = "Chọn khu vực...",
	...props
}: PickerProps<Zone> & { locationId?: string }) {
	return (
		<EntityCombobox<Zone>
			{...props}
			placeholder={placeholder}
			queryKey={[
				...warehouseKeys.zones(),
				"picker",
				{ usableOnly, locationId },
			]}
			queryFn={async (q) =>
				(
					await globalServices.warehouse.listZones({
						q: q || undefined,
						location_id: locationId,
						usable: usableOnly || undefined,
						page_size: 20,
					})
				).data.items
			}
			getId={(x) => x.id}
			getLabel={codeName}
			renderItem={(x) => (
				<span className="flex min-w-0 flex-col">
					<CodeNameItem code={x.code} name={x.name} inactive={!x.is_usable} />
					<span className="text-xs text-muted-foreground">
						Kho {x.location.code}
					</span>
				</span>
			)}
		/>
	);
}

/** Vị trí đã chọn: đủ để hiển thị; `Bin` của danh mục và `StockBin` của phiếu đều khớp */
export type BinOption = Pick<Bin, "id" | "code" | "name" | "bin_type"> & {
	zone: Pick<Bin["zone"], "id" | "code">;
	location: Pick<Bin["location"], "id" | "code">;
	is_usable: boolean;
};

const binPath = (b: BinOption) => `${b.location.code}/${b.zone.code}/${b.code}`;

/** Id các khu vực chứa được loại hàng này (BE: loại khu vực = loại hàng) */
function useZoneIdsFor(itemType: ItemType | undefined) {
	return useQuery({
		queryKey: [...warehouseKeys.zones(), "by-item-type", itemType],
		queryFn: async () =>
			new Set(
				(
					await globalServices.warehouse.listZones({
						zone_type: itemType,
						page_size: 100,
					})
				).data.items.map((z) => z.id),
			),
		enabled: !!itemType,
		staleTime: 5 * 60_000,
	}).data;
}

/**
 * Chọn vị trí lưu kho (chỉ vị trí đang dùng được) cho dòng phiếu.
 * `allowedTypes`: một loại → lọc ở server; nhiều loại → hiện đủ nhưng khoá loại không hợp lệ.
 * `itemType`: khoá vị trí thuộc khu vực không dành cho loại hàng này (BE từ chối khi nhập vào).
 */
export function BinCombobox({
	locationId,
	zoneId,
	allowedTypes,
	itemType,
	isBinDisabled,
	placeholder = "Chọn vị trí...",
	...props
}: Omit<PickerProps<BinOption>, "usableOnly"> & {
	locationId?: string;
	zoneId?: string;
	allowedTypes?: readonly BinType[];
	itemType?: ItemType;
	/** Khoá thêm theo điều kiện riêng (vd trùng vị trí nguồn) */
	isBinDisabled?: (bin: BinOption) => boolean;
}) {
	const serverType = allowedTypes?.length === 1 ? allowedTypes[0] : undefined;
	const zoneIds = useZoneIdsFor(itemType);
	const wrongZone = (b: BinOption) => !!zoneIds && !zoneIds.has(b.zone.id);
	return (
		<EntityCombobox<BinOption>
			{...props}
			placeholder={placeholder}
			queryKey={[
				...warehouseKeys.bins(),
				"picker",
				{ locationId, zoneId, serverType },
			]}
			queryFn={async (q) =>
				(
					await globalServices.warehouse.listBins({
						q: q || undefined,
						location_id: locationId,
						zone_id: zoneId,
						bin_type: serverType,
						usable: true,
						page_size: 30,
					})
				).data.items
			}
			getId={(b) => b.id}
			getLabel={(b) => `${binPath(b)} — ${b.name}`}
			isItemDisabled={(b) =>
				(!!allowedTypes && !allowedTypes.includes(b.bin_type)) ||
				wrongZone(b) ||
				!!isBinDisabled?.(b)
			}
			renderItem={(b) => (
				<span className="flex min-w-0 flex-1 items-center justify-between gap-3">
					<span className="flex min-w-0 flex-col">
						<span className="truncate font-mono text-xs">{binPath(b)}</span>
						<span className="truncate text-xs text-muted-foreground">
							{wrongZone(b) ? "Khu vực không dành cho loại hàng này" : b.name}
						</span>
					</span>
					<Badge variant="outline" className="shrink-0">
						{binTypeLabels[b.bin_type]}
					</Badge>
				</span>
			)}
		/>
	);
}
