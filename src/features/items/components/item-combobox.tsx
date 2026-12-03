import globalServices from "#/api/global";
import type { ItemListQuery } from "#/api/item-api";
import type { ItemType } from "#/api/vendor-api";
import {
	CodeNameItem,
	EntityCombobox,
	type EntityComboboxProps,
} from "#/components/common/entity-combobox";
import { itemTypeLabels } from "../constants";
import { itemKeys } from "../queries";

/** Thông tin tối thiểu để hiển thị hàng đã chọn (khớp cả `Item` lẫn `ItemRef`) */
export type ItemOption = {
	id: string;
	code: string;
	name: string;
	item_type: ItemType;
	is_active: boolean;
};

/** Chọn hàng hoá đang dùng, lọc thêm theo `filter` (vd chỉ hàng quản lý tồn kho) */
export function ItemCombobox({
	filter,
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
> & { filter?: Omit<ItemListQuery, "q" | "page" | "page_size"> }) {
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
				).data.items
			}
			getId={(x) => x.id}
			getLabel={(x) => `${x.code} — ${x.name}`}
			renderItem={(x) => (
				<span className="flex w-full items-baseline justify-between gap-2">
					<CodeNameItem code={x.code} name={x.name} inactive={!x.is_active} />
					<span className="shrink-0 text-xs text-muted-foreground">
						{itemTypeLabels[x.item_type]}
					</span>
				</span>
			)}
		/>
	);
}
