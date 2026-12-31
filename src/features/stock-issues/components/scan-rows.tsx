import { SaveIcon, ScanLineIcon, Trash2Icon } from "lucide-react";
import type { ReactNode } from "react";
import { useCallback, useState } from "react";
import { isFetchAPIError } from "#/api/api";
import { CodeName, WRAP_SELECT } from "#/components/common/code-name";
import { ConfirmDialog } from "#/components/common/confirm-dialog";
import { DecimalInput } from "#/components/common/decimal-input";
import { WarningBox } from "#/components/common/warning-box";
import { Button } from "#/components/ui/button";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";
import { Spinner } from "#/components/ui/spinner";
import { TableCell, TableRow } from "#/components/ui/table";
import { toast } from "#/components/ui/toast";
import { LotBinSelect } from "#/features/lots/components/lot-combobox";
import { ItemCell, LotCell } from "#/features/stock-docs/components/line-cells";
import { getErrorMessage } from "#/lib/form-errors";
import { formatNumber } from "#/lib/format";
import { cn } from "#/lib/utils";
import { useIssueMutations } from "../hooks";
import {
	lineProblem,
	materialsForItem,
	packagesQty,
	patchRow,
	rowInput,
	rowMissing,
	rowNeed,
	type ScanContext,
	type ScanRow,
	setRowQty,
} from "../scan-rows";
import type { ScanRowStore } from "../use-scan-rows";

const PENDING =
	"bg-amber-50 hover:bg-amber-50 dark:bg-amber-950/30 dark:hover:bg-amber-950/30";

export function focusMissingQty() {
	const inputs = [
		...document.querySelectorAll<HTMLInputElement>("[data-scan-qty]"),
	];
	return inputs.find((x) => !x.value) ?? inputs[0] ?? true;
}

const TABLE_MIN_WIDTH = 640;

export function useNarrowTable() {
	const [narrow, setNarrow] = useState(false);
	const ref = useCallback((el: HTMLElement | null) => {
		if (!el) return;
		const observer = new ResizeObserver(([entry]) => {
			if (entry) setNarrow(entry.contentRect.width < TABLE_MIN_WIDTH);
		});
		observer.observe(el);
		return () => observer.disconnect();
	}, []);
	return { ref, narrow };
}

type Props = { store: ScanRowStore; ctx: ScanContext; issueStrictBin: boolean };

function useRowParts({ store, ctx, issueStrictBin }: Props) {
	const { rows, update } = store;
	return (row: ScanRow) => {
		const uom = row.lot.item.base_uom_code;
		const materials = materialsForItem(ctx.order, row.lot.item.id);
		const need = rowNeed(row, rows, ctx);
		const missing = rowMissing(row, ctx);
		const saved = ctx.lines.filter((l) => l.lot.id === row.lot.id);
		const patch = (change: Partial<ScanRow>) =>
			update((all) => patchRow(all, row.id, change, ctx));

		const item: ReactNode = (
			<div className="space-y-1.5">
				<ItemCell item={row.lot.item} />
				{row.packages.length > 0 && (
					<div className="text-xs whitespace-normal text-muted-foreground">
						{row.packages.length} thùng · {formatNumber(packagesQty(row))} {uom}
					</div>
				)}
				{saved.length > 0 && (
					<div className="text-xs whitespace-normal text-muted-foreground">
						Phiếu đã có lô này ở dòng {saved.map((l) => l.line_no).join(", ")}
					</div>
				)}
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
				<div
					className={cn(
						"text-xs whitespace-normal",
						row.problem
							? "text-destructive"
							: "font-medium text-amber-800 dark:text-amber-300",
					)}
				>
					{row.problem ?? missing ?? "Chưa lưu vào phiếu"}
				</div>
			</div>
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
				{row.from?.qty_base !== undefined && (
					<div className="mt-1 text-xs text-muted-foreground">
						Tồn {formatNumber(row.from.qty_base)} {uom}
					</div>
				)}
			</div>
		);

		const qty: ReactNode = (
			<div className="space-y-1 text-right">
				<div className="flex items-center justify-end gap-1.5">
					<DecimalInput
						data-scan-qty
						value={row.qty}
						aria-label={`Số lượng ${row.lot.item.code} lô ${row.lot.lot_code}`}
						aria-invalid={!!row.problem || undefined}
						placeholder="Số lượng"
						enterKeyHint="next"
						className="h-9 w-32 bg-background text-right tabular-nums"
						onValueChange={(next) =>
							update((all) => setRowQty(all, row.id, next))
						}
						onKeyDown={(e) => {
							if (e.key !== "Enter") return;
							e.preventDefault();
							const inputs = [
								...document.querySelectorAll<HTMLInputElement>(
									"[data-scan-qty]",
								),
							];
							const next = inputs[inputs.indexOf(e.currentTarget) + 1];
							if (next) {
								next.focus();
								next.select();
							} else e.currentTarget.blur();
						}}
					/>
					<span className="min-w-8 text-left text-xs">{uom}</span>
				</div>
				{need !== undefined && (
					<div className="text-xs text-muted-foreground">
						{Number(need) > 0
							? `Định mức còn cần ${formatNumber(need)} ${uom}`
							: "Định mức đã đủ"}
					</div>
				)}
			</div>
		);

		const remove: ReactNode = (
			<Button
				variant="ghost"
				size="icon-sm"
				aria-label={`Bỏ dòng quét ${row.lot.lot_code}`}
				title="Bỏ dòng quét"
				onClick={() => update((all) => all.filter((r) => r.id !== row.id))}
			>
				<Trash2Icon />
			</Button>
		);

		return { item, bin, qty, remove, lot: <LotCell lot={row.lot} /> };
	};
}

export function ScanTableRows({
	columnIds,
	...props
}: Props & { columnIds: string[] }) {
	const partsOf = useRowParts(props);
	return props.store.rows.map((row) => {
		const parts = partsOf(row);
		const cells: Record<string, ReactNode> = {
			line_no: (
				<ScanLineIcon
					className="size-4 text-amber-700 dark:text-amber-400"
					aria-label="Dòng quét chờ lưu"
				/>
			),
			item: parts.item,
			lot: parts.lot,
			bin: (
				<div className="flex w-fit items-start gap-1">
					<div className="flex flex-col gap-2 2xl:flex-row 2xl:gap-4">
						{parts.bin}
						{parts.qty}
					</div>
					{parts.remove}
				</div>
			),
		};
		const spanFrom = columnIds.indexOf("bin");
		return (
			<TableRow key={row.id} className={PENDING}>
				{columnIds.slice(0, spanFrom + 1).map((id) => (
					<TableCell
						key={id}
						colSpan={id === "bin" ? columnIds.length - spanFrom : undefined}
					>
						{cells[id]}
					</TableCell>
				))}
			</TableRow>
		);
	});
}

export function ScanRowCards(props: Props) {
	const partsOf = useRowParts(props);
	return (
		<ul className="space-y-2">
			{props.store.rows.map((row) => {
				const parts = partsOf(row);
				return (
					<li
						key={row.id}
						className={cn("space-y-3 rounded-2xl border p-3 text-sm", PENDING)}
					>
						<div className="flex items-start gap-2">
							<div className="min-w-0 flex-1">{parts.item}</div>
							{parts.remove}
						</div>
						<div className="flex flex-wrap items-start justify-between gap-3">
							{parts.lot}
							{parts.bin}
						</div>
						{parts.qty}
					</li>
				);
			})}
		</ul>
	);
}

export function ScanRowsBar({
	issueId,
	store,
	ctx,
	onSaved,
}: {
	issueId: string;
	store: ScanRowStore;
	ctx: ScanContext;
	onSaved: (rows: readonly ScanRow[]) => void;
}) {
	const { rows, update } = store;
	const { addLine, addLines } = useIssueMutations(issueId);
	const [saving, setSaving] = useState(false);
	const [clearing, setClearing] = useState(false);
	const ready = rows.filter((r) => !rowMissing(r, ctx));
	const waiting = rows.length - ready.length;

	const done = (saved: readonly ScanRow[]) => {
		const ids = new Set(saved.map((r) => r.id));
		update((all) => all.filter((r) => !ids.has(r.id)));
		onSaved(saved);
	};

	const saveOneByOne = async () => {
		const saved: ScanRow[] = [];
		for (const row of ready) {
			try {
				await addLine.mutateAsync(rowInput(row));
				saved.push(row);
				done([row]);
			} catch (error) {
				const problem = lineProblem(getErrorMessage(error));
				update((all) =>
					all.map((r) => (r.id === row.id ? { ...r, problem } : r)),
				);
				if (!isFetchAPIError(error) || error.status !== 422) break;
			}
		}
		return saved.length;
	};

	const save = async () => {
		setSaving(true);
		try {
			let count = ready.length;
			try {
				await addLines.mutateAsync(ready.map(rowInput));
				done(ready);
			} catch (error) {
				if (!isFetchAPIError(error) || error.status !== 422) throw error;
				count = await saveOneByOne();
			}
			const failed = ready.length - count;
			toast.add({
				type: failed > 0 ? "warning" : "success",
				title:
					failed > 0
						? `Đã lưu ${count} dòng, còn ${failed} dòng chưa lưu được`
						: `Đã lưu ${count} dòng vào phiếu`,
				description:
					failed > 0
						? "Xem lý do ở các dòng báo đỏ."
						: waiting > 0
							? `Còn ${waiting} dòng chờ nhập.`
							: undefined,
			});
		} catch (error) {
			toast.add({ type: "error", title: getErrorMessage(error) });
		} finally {
			setSaving(false);
		}
	};

	return (
		<WarningBox className="flex flex-wrap items-center justify-between gap-3">
			<div>
				<div className="font-medium">
					{rows.length} dòng đã quét, chưa lưu vào phiếu
				</div>
				<div className="text-xs">
					{waiting > 0
						? `${waiting} dòng còn chờ nhập.`
						: "Các dòng đã đủ thông tin."}{" "}
					Dòng chờ chỉ có trên máy này cho tới khi lưu.
				</div>
			</div>
			<div className="flex flex-wrap gap-2">
				<Button
					variant="outline"
					disabled={saving}
					onClick={() => setClearing(true)}
				>
					<Trash2Icon />
					Bỏ hết
				</Button>
				<Button disabled={saving || ready.length === 0} onClick={save}>
					{saving ? <Spinner /> : <SaveIcon />}
					Lưu các dòng đã quét ({ready.length})
				</Button>
			</div>
			<ConfirmDialog
				open={clearing}
				onOpenChange={setClearing}
				title={`Bỏ ${rows.length} dòng đã quét?`}
				description="Các dòng chờ này chưa lưu vào phiếu, bỏ rồi phải quét lại."
				confirmLabel="Bỏ hết"
				onConfirm={async () => {
					update(() => []);
				}}
			/>
		</WarningBox>
	);
}
