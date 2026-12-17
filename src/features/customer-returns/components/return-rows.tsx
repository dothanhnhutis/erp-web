import { DecimalInput } from "#/components/common/decimal-input";
import { Button } from "#/components/ui/button";
import {
	BinCombobox,
	type BinOption,
} from "#/features/warehouse/components/warehouse-comboboxes";
import { formatNumber } from "#/lib/format";
import type { ReturnRow } from "../return-lines";

export function ReturnRows({
	rows,
	onQtyChange,
	onBinChange,
}: {
	rows: readonly ReturnRow<BinOption>[];
	onQtyChange: (issueLineId: string, qty: string) => void;
	onBinChange: (issueLineId: string, bin: BinOption | null) => void;
}) {
	return (
		<ul className="divide-y rounded-2xl border">
			{rows.map((row) => {
				const { line, full_qty } = row;
				const id = line.issue_line_id;
				const base = line.item.base_uom_code;
				return (
					<li
						key={id}
						className="grid gap-3 px-3 py-3 sm:grid-cols-[minmax(0,1fr)_11rem_minmax(0,14rem)]"
					>
						<div className="min-w-0">
							<div className="text-sm font-medium break-words">
								{line.item.name}
							</div>
							<div className="text-xs text-muted-foreground">
								Dòng {line.line_no} ·{" "}
								<span className="font-mono">{line.item.code}</span> · lô{" "}
								<span className="font-mono">{line.lot.lot_code}</span>
							</div>
							<div className="text-xs text-muted-foreground">
								Đã xuất {formatNumber(line.qty)} {line.uom_code} · khách còn giữ{" "}
								{formatNumber(row.remaining_qty_base)} {base}
							</div>
						</div>
						<div className="space-y-1">
							<div className="flex items-center gap-2">
								<DecimalInput
									aria-label={`Số lượng trả dòng ${line.line_no}`}
									aria-invalid={!!row.qtyProblem || undefined}
									className="text-right tabular-nums"
									placeholder="Không trả"
									value={row.qty}
									onValueChange={(qty) => onQtyChange(id, qty)}
								/>
								<span className="shrink-0 text-sm text-muted-foreground">
									{line.uom_code}
								</span>
							</div>
							{row.qtyProblem ? (
								<p className="text-xs text-destructive">{row.qtyProblem}</p>
							) : (
								full_qty &&
								row.qty !== full_qty && (
									<Button
										type="button"
										variant="link"
										size="sm"
										className="h-auto p-0 text-xs"
										onClick={() => onQtyChange(id, full_qty)}
									>
										Trả hết {formatNumber(full_qty)} {line.uom_code}
									</Button>
								)
							)}
						</div>
						<div className="space-y-1">
							<BinCombobox
								id={`return-bin-${id}`}
								value={row.bin}
								onChange={(bin) => onBinChange(id, bin)}
								allowedTypes={["RETURNS"]}
								itemType={line.item.item_type}
								placeholder="Vị trí hàng trả..."
								invalid={!!row.binProblem}
							/>
							{row.binProblem && (
								<p className="text-xs text-destructive">{row.binProblem}</p>
							)}
						</div>
					</li>
				);
			})}
		</ul>
	);
}
