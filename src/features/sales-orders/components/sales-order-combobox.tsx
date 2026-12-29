import globalServices from "#/api/global";
import type { SalesOrder, SalesOrderRef } from "#/api/sales-order-api";
import {
	EntityCombobox,
	type EntityComboboxProps,
} from "#/components/common/entity-combobox";
import { formatDate } from "#/lib/format";
import { soKeys } from "../queries";

export type SalesOrderOption = SalesOrderRef & Partial<SalesOrder>;

export function SalesOrderCombobox({
	customerId,
	placeholder = "Chọn đơn bán đang giao...",
	...props
}: Pick<
	EntityComboboxProps<SalesOrderOption>,
	| "value"
	| "onChange"
	| "placeholder"
	| "disabled"
	| "clearable"
	| "id"
	| "invalid"
	| "className"
> & { customerId?: string }) {
	return (
		<EntityCombobox<SalesOrderOption>
			{...props}
			placeholder={placeholder}
			queryKey={[...soKeys.all, "picker", { customerId }]}
			queryFn={async (q) => {
				const list = (status: "CONFIRMED" | "PARTIALLY_DELIVERED") =>
					globalServices.salesOrder.list({
						q: q || undefined,
						status,
						customer_id: customerId,
						page_size: 20,
					});
				const [partial, confirmed] = await Promise.all([
					list("PARTIALLY_DELIVERED"),
					list("CONFIRMED"),
				]);
				return [...partial.data.items, ...confirmed.data.items];
			}}
			getId={(x) => x.id}
			getLabel={(x) => x.so_number}
			renderItem={(x) => (
				<span className="flex w-full items-baseline justify-between gap-3">
					<span className="flex min-w-0 flex-col">
						<span className="font-mono text-sm">{x.so_number}</span>
						<span className="text-xs break-words text-muted-foreground">
							{x.customer?.name}
						</span>
					</span>
					<span className="shrink-0 text-xs text-muted-foreground">
						{formatDate(x.order_date)}
						{x.status === "PARTIALLY_DELIVERED" && " · giao một phần"}
					</span>
				</span>
			)}
		/>
	);
}
