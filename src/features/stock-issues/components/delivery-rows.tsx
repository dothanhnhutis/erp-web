import { DecimalInput } from "#/components/common/decimal-input";
import { Checkbox } from "#/components/ui/checkbox";
import type {
	DeliveryDraft,
	DeliveryRow,
} from "#/features/sales-orders/delivery";
import { formatNumber } from "#/lib/format";

export function DeliveryRows({
	rows,
	onChange,
}: {
	rows: readonly DeliveryRow[];
	onChange: (lineId: string, patch: DeliveryDraft) => void;
}) {
	return (
		<ul className="divide-y rounded-2xl border">
			{rows.map((row) => {
				const { line } = row;
				const id = `delivery-${line.id}`;
				return (
					<li
						key={line.id}
						className="flex flex-wrap items-start gap-x-3 gap-y-2 px-3 py-3"
					>
						<Checkbox
							id={id}
							className="mt-1"
							checked={row.checked}
							onCheckedChange={(checked) => onChange(line.id, { checked })}
						/>
						<label htmlFor={id} className="min-w-40 flex-1 cursor-pointer">
							<span className="block text-sm font-medium break-words">
								{line.item.name}
							</span>
							<span className="block text-xs text-muted-foreground">
								Dòng {line.line_no} ·{" "}
								<span className="font-mono">{line.item.code}</span> · còn phải
								giao {formatNumber(row.remaining_qty_base)}{" "}
								{line.item.base_uom_code}
							</span>
						</label>
						<div className="w-full space-y-1 sm:w-44">
							<div className="flex items-center gap-2">
								<DecimalInput
									aria-label={`Số lượng xuất dòng ${line.line_no}`}
									aria-invalid={!!row.problem || undefined}
									className="text-right tabular-nums"
									disabled={!row.checked}
									value={row.qty}
									onValueChange={(qty) => onChange(line.id, { qty })}
								/>
								<span className="shrink-0 text-sm text-muted-foreground">
									{row.uom_code}
								</span>
							</div>
							{row.problem && (
								<p className="text-xs text-destructive">{row.problem}</p>
							)}
						</div>
					</li>
				);
			})}
		</ul>
	);
}
