import type { ReactNode } from "react";
import { CodeName, WRAP_SELECT } from "#/components/common/code-name";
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
import { formatNumber } from "#/lib/format";
import { cn } from "#/lib/utils";
import {
	materialsForItem,
	patchRow,
	rowMissing,
	rowNeed,
	type ScanContext,
	type ScanRow,
} from "../scan-rows";

export function issueRowParts({
	store,
	ctx,
	issueStrictBin,
}: {
	store: ScanRowStore<ScanRow>;
	ctx: ScanContext;
	issueStrictBin: boolean;
}) {
	return (row: ScanRow): ScanRowParts => {
		const uom = row.lot.item.base_uom_code;
		const materials = materialsForItem(ctx.order, row.lot.item.id);
		const need = rowNeed(row, store.rows, ctx);
		const patch = (change: Partial<ScanRow>) =>
			store.update((all) => patchRow(all, row.id, change, ctx));

		const item: ReactNode = (
			<ScanRowItem
				row={row}
				savedLines={ctx.lines}
				missing={rowMissing(row, ctx)}
			>
				{materials.length > 1 && (
					<Select<string | null>
						value={row.material_id || null}
						onValueChange={(id) => patch({ material_id: id ?? "" })}
						items={materials.map((m) => ({
							value: m.id,
							label: `${m.phase_code ? `Pha ${m.phase_code} · ` : ""}dòng ${m.line_no}`,
						}))}
					>
						<SelectTrigger
							className={cn(WRAP_SELECT, "min-w-44 bg-background")}
							aria-label={`Dòng định mức của ${row.lot.item.code}`}
						>
							<SelectValue placeholder="Chọn dòng định mức..." />
						</SelectTrigger>
						<SelectContent>
							{materials.map((m) => (
								<SelectItem key={m.id} value={m.id}>
									<CodeName
										name={`${m.phase_code ? `Pha ${m.phase_code} · ` : ""}dòng ${m.line_no}`}
										note={`còn ${formatNumber(m.remaining_qty_base)} ${uom}`}
									/>
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				)}
			</ScanRowItem>
		);

		const bin: ReactNode = (
			<div className="w-52 max-w-full">
				<LotBinSelect
					id={`scan-bin-${row.id}`}
					lotId={row.lot.id}
					value={row.from}
					current={row.from?.bin}
					onChange={(from) => patch({ from })}
					allowedTypes={issueStrictBin ? ["PRESERVATION"] : undefined}
					hideQty
					placeholder="Chọn vị trí..."
				/>
				<ScanRowStock row={row} />
			</div>
		);

		const qty: ReactNode = (
			<ScanRowQty
				row={row}
				store={store}
				hint={
					need === undefined
						? undefined
						: Number(need) > 0
							? `Định mức còn cần ${formatNumber(need)} ${uom}`
							: "Định mức đã đủ"
				}
			/>
		);

		return { item, bin, qty };
	};
}
