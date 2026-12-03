import globalServices from "#/api/global";
import type { VendorRef } from "#/api/vendor-api";
import {
	CodeNameItem,
	EntityCombobox,
	type EntityComboboxProps,
} from "#/components/common/entity-combobox";
import { vendorKeys } from "../queries";

/** Chọn nhà cung cấp (mặc định chỉ NCC đang dùng) */
export function VendorCombobox({
	activeOnly = true,
	placeholder = "Chọn nhà cung cấp...",
	...props
}: Pick<
	EntityComboboxProps<VendorRef>,
	| "value"
	| "onChange"
	| "placeholder"
	| "disabled"
	| "clearable"
	| "id"
	| "invalid"
	| "className"
> & { activeOnly?: boolean }) {
	return (
		<EntityCombobox<VendorRef>
			{...props}
			placeholder={placeholder}
			queryKey={[...vendorKeys.all, "picker", { activeOnly }]}
			queryFn={async (q) =>
				(
					await globalServices.vendor.list({
						q: q || undefined,
						is_active: activeOnly || undefined,
						page_size: 20,
					})
				).data.items
			}
			getId={(v) => v.id}
			getLabel={(v) => `${v.code} — ${v.name}`}
			renderItem={(v) => (
				<CodeNameItem code={v.code} name={v.name} inactive={!v.is_active} />
			)}
		/>
	);
}
