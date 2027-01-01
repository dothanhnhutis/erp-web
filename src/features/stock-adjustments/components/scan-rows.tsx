import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";
import { LotBinSelect } from "#/features/lots/components/lot-combobox";
import {
	ScanRowItem,
	type ScanRowParts,
	ScanRowQty,
	ScanRowStock,
} from "#/features/scan/rows/scan-row-views";
import type { ScanRowStore } from "#/features/scan/rows/use-scan-rows";
import {
	type AdjustmentDirection,
	adjustmentDirectionLabels,
} from "#/features/stock-docs/constants";
import { BinCombobox } from "#/features/warehouse/components/warehouse-comboboxes";
import {
	type AdjustmentScanRow,
	adjustmentRowMissing,
	directionOf,
	patchAdjustmentRow,
} from "../scan-rows";

export function adjustmentRowParts({
	store,
	savedLines,
	directions,
}: {
	store: ScanRowStore<AdjustmentScanRow>;
	savedLines: readonly { line_no: number; lot: { id: string } }[];
	directions: readonly AdjustmentDirection[];
}) {
	return (row: AdjustmentScanRow): ScanRowParts => {
		const patch = (change: Partial<AdjustmentScanRow>) =>
			store.update((all) => patchAdjustmentRow(all, row.id, change));
		const direction = directionOf(row, directions);
		const stocked = row.from?.qty_base === undefined ? null : row.from;
		return {
			item: (
				<ScanRowItem
					row={row}
					savedLines={savedLines}
					missing={adjustmentRowMissing(row, directions)}
				/>
			),
			bin: (
				<div className="w-60 max-w-full space-y-1.5">
					{directions.length > 1 && (
						<Select<string | null>
							value={row.direction || null}
							onValueChange={(next) =>
								patch({ direction: (next ?? "") as AdjustmentDirection | "" })
							}
							items={directions.map((d) => ({
								value: d,
								label: adjustmentDirectionLabels[d],
							}))}
						>
							<SelectTrigger
								className="w-full"
								aria-label={`Tăng hay giảm lô ${row.lot.lot_code}`}
							>
								<SelectValue placeholder="Tăng hay giảm..." />
							</SelectTrigger>
							<SelectContent>
								{directions.map((d) => (
									<SelectItem key={d} value={d}>
										{adjustmentDirectionLabels[d]}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					)}
					<div>
						{direction === "increase" ? (
							<BinCombobox
								id={`scan-bin-${row.id}`}
								value={row.from?.bin ?? null}
								onChange={(bin) => patch({ from: bin && { bin } })}
								itemType={row.lot.item.item_type}
								placeholder="Chọn vị trí..."
							/>
						) : (
							<LotBinSelect
								id={`scan-bin-${row.id}`}
								lotId={row.lot.id}
								value={stocked}
								current={stocked?.bin}
								onChange={(from) => patch({ from })}
								hideQty
								placeholder="Chọn vị trí..."
							/>
						)}
						<ScanRowStock row={row} />
					</div>
				</div>
			),
			qty: (
				<ScanRowQty
					row={row}
					store={store}
					placeholder={
						direction === "increase"
							? "Lượng tăng"
							: direction === "decrease"
								? "Lượng giảm"
								: "Số lượng"
					}
				/>
			),
		};
	};
}
