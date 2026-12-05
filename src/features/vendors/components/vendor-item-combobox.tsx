import globalServices from "#/api/global";
import type { ItemRef } from "#/api/vendor-api";
import {
	CodeNameItem,
	EntityCombobox,
	type EntityComboboxProps,
} from "#/components/common/entity-combobox";
import { itemTypeLabels } from "#/features/items/constants";
import { vendorKeys } from "../queries";

/** Chọn hàng (đang dùng) trong danh sách hàng NCC cung cấp. Cần quyền VENDOR_VIEW */
export function VendorItemCombobox({
	vendorId,
	placeholder = "Chọn hàng của NCC...",
	...props
}: Pick<
	EntityComboboxProps<ItemRef>,
	| "value"
	| "onChange"
	| "placeholder"
	| "disabled"
	| "id"
	| "invalid"
	| "className"
> & { vendorId: string }) {
	return (
		<EntityCombobox<ItemRef>
			{...props}
			placeholder={placeholder}
			queryKey={[...vendorKeys.items(vendorId), "picker"]}
			queryFn={async (q) =>
				(
					await globalServices.vendor.items(vendorId, {
						q: q || undefined,
						is_active: true,
						page_size: 20,
					})
				).data.items.map((row) => row.item)
			}
			getId={(x) => x.id}
			getLabel={(x) => `${x.code} — ${x.name}`}
			renderItem={(x) => (
				<CodeNameItem
					code={x.code}
					name={x.name}
					meta={`${itemTypeLabels[x.item_type]} · ${x.base_uom_code}`}
				/>
			)}
		/>
	);
}
