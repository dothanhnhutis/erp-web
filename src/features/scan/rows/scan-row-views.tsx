import { SaveIcon, ScanLineIcon, Trash2Icon } from "lucide-react";
import type { ReactNode } from "react";
import { useCallback, useState } from "react";
import { isFetchAPIError } from "#/api/api";
import { ConfirmDialog } from "#/components/common/confirm-dialog";
import { DecimalInput } from "#/components/common/decimal-input";
import { WarningBox } from "#/components/common/warning-box";
import { Button } from "#/components/ui/button";
import { Spinner } from "#/components/ui/spinner";
import { TableCell, TableRow } from "#/components/ui/table";
import { toast } from "#/components/ui/toast";
import { ItemCell, LotCell } from "#/features/stock-docs/components/line-cells";
import { getErrorMessage } from "#/lib/form-errors";
import { formatNumber } from "#/lib/format";
import { cn } from "#/lib/utils";
import { lineProblem, packagesQty, type ScanRowBase, setRowQty } from "./rows";
import type { ScanRowStore } from "./use-scan-rows";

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

export type ScanRowParts = { item: ReactNode; bin: ReactNode; qty: ReactNode };

export function ScanRowItem({
	row,
	savedLines,
	missing,
	children,
}: {
	row: ScanRowBase;
	savedLines: readonly { line_no: number; lot: { id: string } }[];
	missing?: string;
	children?: ReactNode;
}) {
	const saved = savedLines.filter((l) => l.lot.id === row.lot.id);
	return (
		<div className="space-y-1.5">
			<ItemCell item={row.lot.item} />
			{row.packages.length > 0 && (
				<div className="text-xs whitespace-normal text-muted-foreground">
					{row.packages.length} thùng · {formatNumber(packagesQty(row))}{" "}
					{row.lot.item.base_uom_code}
				</div>
			)}
			{saved.length > 0 && (
				<div className="text-xs whitespace-normal text-muted-foreground">
					Phiếu đã có lô này ở dòng {saved.map((l) => l.line_no).join(", ")}
				</div>
			)}
			{children}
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
}

export function ScanRowStock({ row }: { row: ScanRowBase }) {
	if (row.from?.qty_base === undefined) return null;
	return (
		<div className="mt-1 text-xs text-muted-foreground">
			Tồn {formatNumber(row.from.qty_base)} {row.lot.item.base_uom_code}
		</div>
	);
}

export function ScanRowQty<T extends ScanRowBase>({
	row,
	store,
	placeholder = "Số lượng",
	hint,
	unit,
}: {
	row: T;
	store: ScanRowStore<T>;
	placeholder?: string;
	hint?: ReactNode;
	unit?: ReactNode;
}) {
	return (
		<div className="space-y-1 text-right">
			<div className="flex items-center justify-end gap-1.5">
				<DecimalInput
					data-scan-qty
					value={row.qty}
					aria-label={`Số lượng ${row.lot.item.code} lô ${row.lot.lot_code}`}
					aria-invalid={!!row.problem || undefined}
					placeholder={placeholder}
					enterKeyHint="next"
					className="h-9 w-32 bg-background text-right tabular-nums"
					onValueChange={(next) =>
						store.update((all) => setRowQty(all, row.id, next))
					}
					onKeyDown={(e) => {
						if (e.key !== "Enter") return;
						e.preventDefault();
						const inputs = [
							...document.querySelectorAll<HTMLInputElement>("[data-scan-qty]"),
						];
						const next = inputs[inputs.indexOf(e.currentTarget) + 1];
						if (next) {
							next.focus();
							next.select();
						} else e.currentTarget.blur();
					}}
				/>
				{unit ?? (
					<span className="min-w-8 text-left text-xs">
						{row.lot.item.base_uom_code}
					</span>
				)}
			</div>
			{hint && <div className="text-xs text-muted-foreground">{hint}</div>}
		</div>
	);
}

function RemoveRow<T extends ScanRowBase>({
	row,
	store,
}: {
	row: T;
	store: ScanRowStore<T>;
}) {
	return (
		<Button
			variant="ghost"
			size="icon-sm"
			aria-label={`Bỏ dòng quét ${row.lot.lot_code}`}
			title="Bỏ dòng quét"
			onClick={() => store.update((all) => all.filter((r) => r.id !== row.id))}
		>
			<Trash2Icon />
		</Button>
	);
}

type ViewProps<T extends ScanRowBase> = {
	store: ScanRowStore<T>;
	partsOf: (row: T) => ScanRowParts;
};

export function ScanTableRows<T extends ScanRowBase>({
	columnIds,
	spanFrom,
	store,
	partsOf,
}: ViewProps<T> & { columnIds: string[]; spanFrom: string }) {
	const start = columnIds.indexOf(spanFrom);
	return store.rows.map((row) => {
		const parts = partsOf(row);
		const cells: Record<string, ReactNode> = {
			line_no: (
				<ScanLineIcon
					className="size-4 text-amber-700 dark:text-amber-400"
					aria-label="Dòng quét chờ lưu"
				/>
			),
			item: parts.item,
			lot: <LotCell lot={row.lot} />,
			[spanFrom]: (
				<div className="flex w-fit items-start gap-1">
					<div className="flex flex-col gap-2 2xl:flex-row 2xl:gap-4">
						{parts.bin}
						{parts.qty}
					</div>
					<RemoveRow row={row} store={store} />
				</div>
			),
		};
		return (
			<TableRow key={row.id} className={PENDING}>
				{columnIds.slice(0, start + 1).map((id) => (
					<TableCell
						key={id}
						colSpan={id === spanFrom ? columnIds.length - start : undefined}
					>
						{cells[id]}
					</TableCell>
				))}
			</TableRow>
		);
	});
}

export function ScanRowCards<T extends ScanRowBase>({
	store,
	partsOf,
}: ViewProps<T>) {
	return (
		<ul className="space-y-2">
			{store.rows.map((row) => {
				const parts = partsOf(row);
				return (
					<li
						key={row.id}
						className={cn("space-y-3 rounded-2xl border p-3 text-sm", PENDING)}
					>
						<div className="flex items-start gap-2">
							<div className="min-w-0 flex-1">{parts.item}</div>
							<RemoveRow row={row} store={store} />
						</div>
						<div className="flex flex-wrap items-start justify-between gap-3">
							<LotCell lot={row.lot} />
							{parts.bin}
						</div>
						{parts.qty}
					</li>
				);
			})}
		</ul>
	);
}

export function ScanRowsBar<T extends ScanRowBase>({
	store,
	missingOf,
	saveOne,
	saveAll,
	onSaved,
}: {
	store: ScanRowStore<T>;
	missingOf: (row: T) => string | undefined;
	saveOne: (row: T) => Promise<unknown>;
	saveAll?: (rows: readonly T[]) => Promise<unknown>;
	onSaved: (rows: readonly T[]) => void;
}) {
	const { rows, update } = store;
	const [saving, setSaving] = useState(false);
	const [clearing, setClearing] = useState(false);
	const ready = rows.filter((r) => !missingOf(r));
	const waiting = rows.length - ready.length;

	const done = (saved: readonly T[]) => {
		const ids = new Set(saved.map((r) => r.id));
		update((all) => all.filter((r) => !ids.has(r.id)));
		onSaved(saved);
	};

	const saveOneByOne = async () => {
		let count = 0;
		for (const row of ready) {
			try {
				await saveOne(row);
				count += 1;
				done([row]);
			} catch (error) {
				const problem = lineProblem(getErrorMessage(error));
				update((all) =>
					all.map((r) => (r.id === row.id ? { ...r, problem } : r)),
				);
				if (!isFetchAPIError(error) || error.status !== 422) break;
			}
		}
		return count;
	};

	const save = async () => {
		setSaving(true);
		try {
			let count = ready.length;
			try {
				if (saveAll) {
					await saveAll(ready);
					done(ready);
				} else count = await saveOneByOne();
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
