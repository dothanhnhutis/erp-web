import globalServices from "#/api/global";
import type { UomDimension } from "#/api/item-api";
import type { Uom } from "#/api/uom-api";
import {
	CodeNameItem,
	EntityCombobox,
	type EntityComboboxProps,
} from "#/components/common/entity-combobox";
import { dimensionLabels } from "#/features/items/constants";
import { uomKeys } from "../queries";

/** Chọn đơn vị tính đang bật (tuỳ chọn: chỉ một nhóm, bỏ một nhóm) */
export function UomCombobox({
	dimension,
	excludeDimension,
	placeholder = "Chọn đơn vị tính...",
	...props
}: Pick<
	EntityComboboxProps<Uom>,
	| "value"
	| "onChange"
	| "placeholder"
	| "disabled"
	| "clearable"
	| "id"
	| "invalid"
	| "className"
> & { dimension?: UomDimension; excludeDimension?: UomDimension }) {
	return (
		<EntityCombobox<Uom>
			{...props}
			placeholder={placeholder}
			queryKey={[...uomKeys.all, "picker", { dimension, excludeDimension }]}
			queryFn={async (q) => {
				const { data } = await globalServices.uom.list({
					q: q || undefined,
					dimension,
					is_active: true,
					page_size: 50,
				});
				return excludeDimension
					? data.items.filter((u) => u.dimension !== excludeDimension)
					: data.items;
			}}
			getId={(u) => u.id}
			getLabel={(u) => `${u.code} — ${u.name}`}
			renderItem={(u) => (
				<span className="flex w-full items-baseline justify-between gap-2">
					<CodeNameItem code={u.code} name={u.name} />
					<span className="shrink-0 text-xs text-muted-foreground">
						{dimensionLabels[u.dimension]}
					</span>
				</span>
			)}
		/>
	);
}
