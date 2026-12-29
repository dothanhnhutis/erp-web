import type { CustomerRef } from "#/api/customer-api";
import globalServices from "#/api/global";
import {
	CodeNameItem,
	EntityCombobox,
	type EntityComboboxProps,
} from "#/components/common/entity-combobox";
import { customerKeys } from "../queries";

export function CustomerCombobox({
	activeOnly = true,
	placeholder = "Chọn khách hàng...",
	...props
}: Pick<
	EntityComboboxProps<CustomerRef>,
	| "value"
	| "onChange"
	| "placeholder"
	| "disabled"
	| "clearable"
	| "id"
	| "invalid"
	| "className"
	| "compact"
> & { activeOnly?: boolean }) {
	return (
		<EntityCombobox<CustomerRef>
			{...props}
			placeholder={placeholder}
			queryKey={[...customerKeys.all, "picker", { activeOnly }]}
			queryFn={async (q) =>
				(
					await globalServices.customer.list({
						q: q || undefined,
						is_active: activeOnly || undefined,
						page_size: 20,
					})
				).data.items
			}
			getId={(v) => v.id}
			getLabel={(v) => v.name}
			getCode={(v) => v.code}
			renderItem={(v) => (
				<CodeNameItem code={v.code} name={v.name} inactive={!v.is_active} />
			)}
		/>
	);
}
