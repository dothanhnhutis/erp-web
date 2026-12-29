import globalServices from "#/api/global";
import type { ItemRef } from "#/api/vendor-api";
import {
	CodeNameItem,
	EntityCombobox,
	type EntityComboboxProps,
} from "#/components/common/entity-combobox";
import { itemTypeLabels } from "#/features/items/constants";
import { vendorKeys } from "../queries";

export type VendorItemOption = ItemRef & {
	vendor_item_code?: string | null;
	vendor_item_name?: string | null;
};

export function VendorItemCombobox({
	vendorId,
	placeholder = "Chọn hàng của NCC...",
	...props
}: Pick<
	EntityComboboxProps<VendorItemOption>,
	| "value"
	| "onChange"
	| "placeholder"
	| "disabled"
	| "id"
	| "invalid"
	| "className"
> & { vendorId: string }) {
	return (
		<EntityCombobox<VendorItemOption>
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
				).data.items.map((row) => ({
					...row.item,
					vendor_item_code: row.vendor_item_code,
					vendor_item_name: row.vendor_item_name,
				}))
			}
			getId={(x) => x.id}
			getLabel={(x) => x.name}
			getCode={(x) => x.code}
			renderItem={(x) => (
				<CodeNameItem
					code={x.code}
					name={x.name}
					meta={[
						`${itemTypeLabels[x.item_type]} · ${x.base_uom_code}`,
						x.vendor_item_code && `NCC: ${x.vendor_item_code}`,
						x.vendor_item_name,
					]
						.filter(Boolean)
						.join(" · ")}
				/>
			)}
		/>
	);
}
