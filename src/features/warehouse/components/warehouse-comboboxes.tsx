import globalServices from "#/api/global";
import type { Location, Zone } from "#/api/warehouse-api";
import {
	CodeNameItem,
	EntityCombobox,
	type EntityComboboxProps,
} from "#/components/common/entity-combobox";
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
