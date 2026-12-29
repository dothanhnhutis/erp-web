import globalServices from "#/api/global";
import type { ItemListQuery } from "#/api/item-api";
import type { ItemType } from "#/api/vendor-api";
import {
	CodeNameItem,
	EntityCombobox,
	type EntityComboboxProps,
} from "#/components/common/entity-combobox";
import { itemTypeLabels } from "../constants";
import { itemName } from "../item-name";
import { itemKeys } from "../queries";

export type ItemOption = {
	id: string;
	code: string;
	name: string;
	item_type: ItemType;
	is_active: boolean;
	is_lot_managed?: boolean;
};

export function ItemCombobox({
	filter,
	allowedTypes,
	isItemDisabled,
	placeholder = "Chọn hàng hoá...",
	...props
}: Pick<
	EntityComboboxProps<ItemOption>,
	| "value"
	| "onChange"
	| "placeholder"
	| "disabled"
	| "clearable"
	| "id"
	| "invalid"
	| "className"
	| "compact"
	| "oneLine"
> & {
	filter?: Omit<ItemListQuery, "q" | "page" | "page_size">;
	allowedTypes?: readonly ItemType[];
	isItemDisabled?: (item: ItemOption) => boolean;
}) {
	return (
		<EntityCombobox<ItemOption>
			{...props}
			placeholder={placeholder}
			queryKey={[...itemKeys.all, "picker", filter ?? {}]}
			queryFn={async (q) =>
				(
					await globalServices.item.list({
						is_active: true,
						...filter,
						q: q || undefined,
						page_size: 20,
					})
				).data.items.map((x) => ({ ...x, name: itemName(x) }))
			}
			getId={(x) => x.id}
			getLabel={(x) => x.name}
			getCode={(x) => x.code}
			isItemDisabled={
				allowedTypes || isItemDisabled
					? (x) =>
							(!!allowedTypes && !allowedTypes.includes(x.item_type)) ||
							!!isItemDisabled?.(x)
					: undefined
			}
			contentClassName="min-w-80"
			renderItem={(x) => (
				<CodeNameItem
					code={x.code}
					name={x.name}
					meta={itemTypeLabels[x.item_type]}
					inactive={!x.is_active}
				/>
			)}
		/>
	);
}
