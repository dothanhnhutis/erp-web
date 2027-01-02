import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { CodeName, WRAP_SELECT } from "#/components/common/code-name";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";
import { itemDetailQueryOptions } from "#/features/items/queries";
import { LotBinSelect } from "#/features/lots/components/lot-combobox";
import {
	ScanRowItem,
	type ScanRowParts,
	ScanRowQty,
	ScanRowStock,
} from "#/features/scan/rows/scan-row-views";
import type { ScanRowStore } from "#/features/scan/rows/use-scan-rows";
import { dec } from "#/lib/decimal";
import { formatNumber } from "#/lib/format";
import { cn } from "#/lib/utils";
import {
	materialsForItem,
	patchRow,
	type RowUnit,
	rowMissing,
	rowNeed,
	type ScanContext,
	type ScanRow,
} from "../scan-rows";

function NeedHint({
	material: m,
	need,
}: {
	material: ReturnType<typeof materialsForItem>[number];
	need: string;
}) {
	const uom = m.item.base_uom_code;
	const taken = dec.positive(dec.sub(m.required_qty_base, need));
	return (
		<>
			<div>
				Định mức {formatNumber(m.required_qty_base)} {uom} · đã có{" "}
				{formatNumber(taken)}
			</div>
			<div className="font-medium text-foreground">
				{Number(need) > 0
					? `Còn cần ${formatNumber(need)} ${uom}`
					: "Định mức đã đủ"}
			</div>
		</>
	);
}

function RowUnitSelect({
	row,
	onChange,
}: {
	row: ScanRow;
	onChange: (unit: RowUnit | undefined) => void;
}) {
	const { item } = row.lot;
	const detail = useQuery(itemDetailQueryOptions(item.id));
	const units = (detail.data?.units ?? []).filter((u) => u.uom.is_active);
	const code = row.unit?.code ?? item.base_uom_code;
	if (units.length < 2)
		return <span className="min-w-8 text-left text-xs">{code}</span>;
	return (
		<Select<string | null>
			value={code}
			onValueChange={(next) => {
				const unit = units.find((u) => u.uom.code === next);
				if (unit)
					onChange(
						unit.source === "BASE"
							? undefined
							: {
									id: unit.uom.id,
									code: unit.uom.code,
									factor: unit.factor_to_base,
								},
					);
			}}
			items={units.map((u) => ({ value: u.uom.code, label: u.uom.code }))}
		>
			<SelectTrigger
				className="w-20 shrink-0 bg-background"
				aria-label={`Đơn vị ${item.code} lô ${row.lot.lot_code}`}
			>
				<SelectValue />
			</SelectTrigger>
			<SelectContent alignItemWithTrigger={false} className="w-auto">
				{units.map((u) => (
					<SelectItem key={u.uom.id} value={u.uom.code}>
						{u.uom.code} — {u.uom.name}
					</SelectItem>
				))}
			</SelectContent>
		</Select>
	);
}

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
		const material = materials.find((m) => m.id === row.material_id);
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
					material && need !== undefined && <NeedHint {...{ material, need }} />
				}
				unit={
					ctx.production && (
						<RowUnitSelect row={row} onChange={(unit) => patch({ unit })} />
					)
				}
			/>
		);

		return { item, bin, qty };
	};
}
