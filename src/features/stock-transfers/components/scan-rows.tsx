import { ArrowDownIcon } from "lucide-react";
import { LotBinSelect } from "#/features/lots/components/lot-combobox";
import {
	ScanRowItem,
	type ScanRowParts,
	ScanRowQty,
	ScanRowStock,
} from "#/features/scan/rows/scan-row-views";
import type { ScanRowStore } from "#/features/scan/rows/use-scan-rows";
import { transferBinTypesForLotStatus } from "#/features/stock-docs/constants";
import { BinCombobox } from "#/features/warehouse/components/warehouse-comboboxes";
import {
	patchTransferRow,
	type TransferScanRow,
	transferRowMissing,
} from "../scan-rows";

export function transferRowParts({
	store,
	savedLines,
}: {
	store: ScanRowStore<TransferScanRow>;
	savedLines: readonly { line_no: number; lot: { id: string } }[];
}) {
	return (row: TransferScanRow): ScanRowParts => {
		const patch = (change: Partial<TransferScanRow>) =>
			store.update((all) => patchTransferRow(all, row.id, change));
		return {
			item: (
				<ScanRowItem
					row={row}
					savedLines={savedLines}
					missing={transferRowMissing(row)}
				/>
			),
			bin: (
				<div className="w-60 max-w-full space-y-1.5">
					<div>
						<LotBinSelect
							id={`scan-from-${row.id}`}
							lotId={row.lot.id}
							value={row.from}
							current={row.from?.bin}
							onChange={(from) => patch({ from })}
							hideQty
							placeholder="Chọn nơi lấy..."
						/>
						<ScanRowStock row={row} />
					</div>
					<ArrowDownIcon
						className="mx-auto size-4 text-muted-foreground"
						aria-hidden
					/>
					<BinCombobox
						id={`scan-to-${row.id}`}
						value={row.to}
						onChange={(to) => patch({ to })}
						allowedTypes={transferBinTypesForLotStatus[row.lot.status]}
						itemType={row.lot.item.item_type}
						isBinDisabled={(b) => b.id === row.from?.bin.id}
						placeholder="Chọn nơi đến..."
					/>
				</div>
			),
			qty: <ScanRowQty row={row} store={store} />,
		};
	};
}
