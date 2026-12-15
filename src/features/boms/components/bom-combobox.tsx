import type { Bom } from "#/api/bom-api";
import globalServices from "#/api/global";
import {
	EntityCombobox,
	type EntityComboboxProps,
} from "#/components/common/entity-combobox";
import { formatDate } from "#/lib/format";
import { bomKeys } from "../queries";

export type BomOption = Pick<
	Bom,
	"id" | "version" | "effective_from" | "effective_to"
> &
	Partial<Pick<Bom, "item" | "production_type" | "status">>;

const period = (b: BomOption) =>
	`từ ${formatDate(b.effective_from)}${b.effective_to ? ` đến trước ${formatDate(b.effective_to)}` : ""}`;

export function BomCombobox({
	itemId,
	placeholder = "Theo ngày bắt đầu (tự chọn)",
	...props
}: Pick<
	EntityComboboxProps<BomOption>,
	| "value"
	| "onChange"
	| "placeholder"
	| "disabled"
	| "clearable"
	| "id"
	| "invalid"
	| "className"
> & { itemId: string | undefined }) {
	return (
		<EntityCombobox<BomOption>
			{...props}
			placeholder={placeholder}
			disabled={props.disabled || !itemId}
			queryKey={[...bomKeys.all, "picker", { itemId }]}
			queryFn={async () =>
				itemId
					? (
							await globalServices.bom.list({
								item_id: itemId,
								status: "ACTIVE",
								page_size: 50,
							})
						).data.items
					: []
			}
			getId={(b) => b.id}
			getLabel={(b) =>
				b.effective_from ? `v${b.version} (${period(b)})` : `v${b.version}`
			}
			renderItem={(b) => (
				<span className="flex w-full items-baseline justify-between gap-3">
					<span className="font-mono text-sm">v{b.version}</span>
					<span className="text-xs text-muted-foreground">{period(b)}</span>
				</span>
			)}
		/>
	);
}
