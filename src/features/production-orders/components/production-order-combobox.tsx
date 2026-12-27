import globalServices from "#/api/global";
import type {
	ProductionOrder,
	ProductionOrderStatus,
} from "#/api/production-order-api";
import {
	EntityCombobox,
	type EntityComboboxProps,
} from "#/components/common/entity-combobox";
import { formatNumber } from "#/lib/format";
import { productionOrderKeys } from "../queries";

export type ProductionOrderOption = Pick<
	ProductionOrder,
	"id" | "order_number" | "batch_no"
> &
	Partial<ProductionOrder>;

const USABLE = [
	"RELEASED",
	"IN_PROGRESS",
] as const satisfies readonly ProductionOrderStatus[];

export function ProductionOrderCombobox({
	statuses = USABLE,
	placeholder = "Chọn lệnh sản xuất...",
	...props
}: Pick<
	EntityComboboxProps<ProductionOrderOption>,
	| "value"
	| "onChange"
	| "placeholder"
	| "disabled"
	| "clearable"
	| "id"
	| "invalid"
	| "className"
> & { statuses?: readonly ProductionOrderStatus[] }) {
	return (
		<EntityCombobox<ProductionOrderOption>
			{...props}
			placeholder={placeholder}
			queryKey={[...productionOrderKeys.all, "picker", statuses]}
			queryFn={async (q) => {
				const lists = await Promise.all(
					statuses.map((status) =>
						globalServices.productionOrder.list({
							q: q || undefined,
							status,
							page_size: 20,
						}),
					),
				);
				return lists.flatMap((l) => l.data.items);
			}}
			getId={(x) => x.id}
			getLabel={(x) => `${x.order_number} — mẻ ${x.batch_no}`}
			renderItem={(x) => (
				<span className="flex w-full items-baseline justify-between gap-3">
					<span className="flex min-w-0 flex-col">
						<span className="font-mono text-sm">{x.order_number}</span>
						<span className="truncate text-xs text-muted-foreground">
							{x.item ? `${x.item.code} — ${x.item.name}` : ""}
						</span>
					</span>
					<span className="shrink-0 text-xs text-muted-foreground">
						Mẻ {x.batch_no}
						{x.planned_qty &&
							` · ${formatNumber(x.planned_qty)} ${x.uom_code ?? ""}`}
						{x.status === "IN_PROGRESS" && " · đang SX"}
					</span>
				</span>
			)}
		/>
	);
}
