import globalServices from "#/api/global";
import type { ProductionOrder } from "#/api/production-order-api";
import {
	EntityCombobox,
	type EntityComboboxProps,
} from "#/components/common/entity-combobox";
import { formatNumber } from "#/lib/format";
import { productionOrderKeys } from "../queries";

/** Lệnh rút gọn đã chọn (khớp cả `ProductionOrder` lẫn tham chiếu trong phiếu xuất) */
export type ProductionOrderOption = Pick<
	ProductionOrder,
	"id" | "order_number" | "batch_no"
> &
	Partial<ProductionOrder>;

/** Chọn lệnh sản xuất đang chờ xuất nguyên vật liệu (đã phát / đang sản xuất) */
export function ProductionOrderCombobox({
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
>) {
	return (
		<EntityCombobox<ProductionOrderOption>
			{...props}
			placeholder={placeholder}
			queryKey={[...productionOrderKeys.all, "picker"]}
			queryFn={async (q) => {
				const list = (status: "RELEASED" | "IN_PROGRESS") =>
					globalServices.productionOrder.list({
						q: q || undefined,
						status,
						page_size: 20,
					});
				const [released, inProgress] = await Promise.all([
					list("RELEASED"),
					list("IN_PROGRESS"),
				]);
				return [...released.data.items, ...inProgress.data.items];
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
