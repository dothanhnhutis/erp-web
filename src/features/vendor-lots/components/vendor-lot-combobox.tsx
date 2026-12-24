import globalServices from "#/api/global";
import type { VendorLotRef } from "#/api/stock-types";
import {
	EntityCombobox,
	type EntityComboboxProps,
} from "#/components/common/entity-combobox";
import { formatPartialDate } from "#/lib/partial-date";
import { vendorLotKeys } from "../queries";

export function VendorLotCombobox({
	itemId,
	vendorId,
	placeholder = "Chọn lô NCC...",
	...props
}: Pick<
	EntityComboboxProps<VendorLotRef>,
	| "value"
	| "onChange"
	| "placeholder"
	| "disabled"
	| "clearable"
	| "id"
	| "invalid"
	| "className"
> & { itemId: string | undefined; vendorId?: string }) {
	return (
		<EntityCombobox<VendorLotRef>
			{...props}
			disabled={props.disabled || !itemId}
			placeholder={itemId ? placeholder : "Chọn hàng trước"}
			queryKey={[...vendorLotKeys.all, "picker", { itemId, vendorId }]}
			queryFn={async (q) =>
				(
					await globalServices.vendorLot.list({
						item_id: itemId,
						vendor_id: vendorId,
						q: q || undefined,
						page_size: 20,
					})
				).data.items.map(
					(lot): VendorLotRef => ({
						id: lot.id,
						vendor_lot_code: lot.vendor_lot_code,
						vendor: lot.vendor,
						manufacturer: lot.manufacturer,
						origin: lot.origin,
						mfg_date: lot.mfg_date,
						expiry_date: lot.expiry_date,
						has_coa: !!lot.coa,
					}),
				)
			}
			getId={(x) => x.id}
			getLabel={(x) =>
				x.expiry_date
					? `${x.vendor_lot_code} · HSD ${formatPartialDate(x.expiry_date)}`
					: x.vendor_lot_code
			}
			renderItem={(x) => (
				<span className="flex w-full items-baseline justify-between gap-3">
					<span className="flex min-w-0 flex-col">
						<span className="truncate font-mono text-sm">
							{x.vendor_lot_code}
						</span>
						<span className="truncate text-xs text-muted-foreground">
							{x.vendor?.code ?? "Không có NCC"}
							{x.manufacturer && ` · ${x.manufacturer}`}
							{x.origin && ` · ${x.origin}`}
						</span>
					</span>
					<span className="shrink-0 text-xs text-muted-foreground">
						HSD {formatPartialDate(x.expiry_date)}
						{!x.has_coa && " · chưa COA"}
					</span>
				</span>
			)}
		/>
	);
}
