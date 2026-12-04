import globalServices from "#/api/global";
import type { UninvoicedLine } from "#/api/vendor-invoice-api";
import {
	EntityCombobox,
	type EntityComboboxProps,
} from "#/components/common/entity-combobox";
import { formatMoney, formatNumber } from "#/lib/format";
import { viKeys } from "../queries";

/**
 * Chọn một dòng phiếu nhập (theo PO, đã ghi sổ) của NCC còn hàng chưa lập hoá đơn.
 * Khoá các dòng đã có trong hoá đơn hoặc khác loại tiền hoá đơn.
 */
export function UninvoicedLineCombobox({
	vendorId,
	currency,
	excludeIds,
	...props
}: Pick<
	EntityComboboxProps<UninvoicedLine>,
	"value" | "onChange" | "disabled" | "id" | "invalid" | "className"
> & {
	vendorId: string;
	currency: string;
	/** `gr_line_id` đã có trong hoá đơn */
	excludeIds: string[];
}) {
	return (
		<EntityCombobox<UninvoicedLine>
			{...props}
			placeholder="Tìm số phiếu nhập, PO, mã hàng..."
			queryKey={[...viKeys.uninvoiced(), "picker", vendorId]}
			queryFn={async (q) =>
				(
					await globalServices.vendorInvoice.uninvoiced({
						vendor_id: vendorId,
						q: q || undefined,
						page_size: 30,
					})
				).data.items
			}
			getId={(x) => x.gr_line_id}
			getLabel={(x) => `${x.gr_number} #${x.line_no} — ${x.item.code}`}
			isItemDisabled={(x) =>
				excludeIds.includes(x.gr_line_id) || x.currency !== currency
			}
			renderItem={(x) => (
				<span className="flex w-full items-baseline justify-between gap-3">
					<span className="flex min-w-0 flex-col">
						<span className="truncate text-sm">
							<span className="font-mono">{x.item.code}</span> — {x.item.name}
						</span>
						<span className="font-mono text-xs text-muted-foreground">
							{x.gr_number} #{x.line_no} · {x.po_number}
							{x.lot_code && ` · ${x.lot_code}`}
							{excludeIds.includes(x.gr_line_id) && " · đã có trong hoá đơn"}
							{x.currency !== currency && ` · tiền ${x.currency}`}
						</span>
					</span>
					<span className="shrink-0 text-right text-xs whitespace-nowrap text-muted-foreground">
						Còn {formatNumber(x.remaining_qty)} {x.uom_code}
						<span className="block">
							{formatMoney(x.unit_cost, x.currency)} / {x.uom_code}
						</span>
					</span>
				</span>
			)}
		/>
	);
}
