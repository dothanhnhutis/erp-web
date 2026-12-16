import { CheckIcon, PencilIcon, PlusIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { isFetchAPIError, isStaleError } from "#/api/api";
import type { StockCountDetail, StockCountLine } from "#/api/stock-count-api";
import {
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { DecimalInput } from "#/components/common/decimal-input";
import { SearchInput } from "#/components/common/search-input";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { Spinner } from "#/components/ui/spinner";
import { Tabs, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import { lotProblem } from "#/features/scan/prefill";
import {
	ContinuousScanSwitch,
	ScanButton,
	wrongKind,
} from "#/features/scan/scan-button";
import {
	type ScanFeedback,
	ScannerDialog,
} from "#/features/scan/scanner-dialog";
import { useScanResolver } from "#/features/scan/use-scan-resolver";
import {
	BinCell,
	binPath,
	DeltaQty,
	ItemCell,
	LotCell,
} from "#/features/stock-docs/components/line-cells";
import { useDialogState } from "#/hooks/use-dialog-state";
import { getErrorMessage } from "#/lib/form-errors";
import { formatDateTime, formatNumber } from "#/lib/format";
import {
	isValidDecimal,
	normalizeDecimal,
	sameDecimal,
} from "#/lib/master-data";
import { cn } from "#/lib/utils";
import { useCountMutations } from "../hooks";
import {
	AddFoundLotDialog,
	COUNT_QTY_LIMIT,
	COUNT_QTY_MESSAGE,
	CountLineDialog,
	countScopeProblem,
	type FoundLotPrefill,
} from "./count-line-dialogs";

type Filter = "all" | "uncounted" | "diff";

type QtyDraft = { text: string; revision: number };

function CountQtyInput({
	line,
	onSave,
}: {
	line: StockCountLine;
	onSave: (
		lineId: string,
		revision: number,
		qty: string,
	) => Promise<StockCountLine | undefined>;
}) {
	const saved = line.counted_qty_base ?? "";
	const [draft, setDraft] = useState<QtyDraft | null>(null);
	const [state, setState] = useState<"idle" | "saving" | "error" | "stale">(
		"idle",
	);
	const value = draft?.text ?? saved;

	const discard = () => {
		setDraft(null);
		setState("idle");
	};

	const save = async (text: string, revision: number) => {
		setState("saving");
		try {
			const updated = await onSave(line.id, revision, normalizeDecimal(text));
			setDraft((d) =>
				d && d.text !== text && updated
					? { text: d.text, revision: updated.revision }
					: null,
			);
			setState("idle");
		} catch (error) {
			setState(isStaleError(error) ? "stale" : "error");
			toast.add({
				type: "error",
				title: `Dòng ${line.line_no}: ${getErrorMessage(error)}`,
			});
		}
	};

	const commit = async () => {
		if (!draft || state === "stale" || state === "saving") return;
		const next = normalizeDecimal(draft.text);
		if (!next || (saved && sameDecimal(next, saved))) {
			discard();
			return;
		}
		if (!isValidDecimal(next, COUNT_QTY_LIMIT)) {
			setState("error");
			toast.add({ type: "error", title: COUNT_QTY_MESSAGE });
			return;
		}
		await save(draft.text, draft.revision);
	};

	return (
		<div className="space-y-1">
			<div className="flex items-center justify-end gap-1.5">
				<DecimalInput
					data-count-input
					value={value}
					aria-label={`Số đếm dòng ${line.line_no}`}
					aria-invalid={state === "error" || state === "stale" || undefined}
					placeholder="—"
					className="h-8 w-28 text-right tabular-nums"
					onValueChange={(next) => {
						setDraft((d) => ({
							text: next,
							revision: d?.revision ?? line.revision,
						}));
						if (state === "error") setState("idle");
					}}
					onBlur={commit}
					onKeyDown={(e) => {
						if (e.key !== "Enter") return;
						e.preventDefault();
						const inputs = [
							...document.querySelectorAll<HTMLInputElement>(
								"[data-count-input]",
							),
						];
						const next = inputs[inputs.indexOf(e.currentTarget) + 1];
						if (next) next.focus();
						else e.currentTarget.blur();
					}}
				/>
				<span className="w-4 shrink-0">
					{state === "saving" ? (
						<Spinner className="size-4" />
					) : saved && state === "idle" ? (
						<CheckIcon className="size-4 text-emerald-600 dark:text-emerald-400" />
					) : null}
				</span>
			</div>
			{state === "stale" && draft && (
				<div
					role="alert"
					className="ml-auto max-w-64 space-y-1.5 text-right text-xs whitespace-normal text-amber-700 dark:text-amber-400"
				>
					<p>
						{line.counted_by?.username ??
							line.counted_by?.email ??
							"Người khác"}{" "}
						vừa cập nhật:{" "}
						{line.counted_qty_base === null
							? "chưa có số đếm"
							: `${formatNumber(line.counted_qty_base)} ${line.item.base_uom_code}`}
					</p>
					<div className="flex flex-wrap justify-end gap-1">
						<Button variant="outline" size="xs" onClick={discard}>
							Lấy số mới
						</Button>
						<Button
							variant="outline"
							size="xs"
							onClick={() => save(draft.text, line.revision)}
						>
							Ghi số của tôi
						</Button>
					</div>
				</div>
			)}
		</div>
	);
}

const col = createDataTableColumns<StockCountLine>();

export function CountLinesCard({ count }: { count: StockCountDetail }) {
	const counting = count.status === "COUNTING";
	const canEdit = usePermission("STOCK_COUNT_UPDATE") && counting;
	const showBook = usePermission("STOCK_COUNT_POST");
	const { updateLine, scanPackage } = useCountMutations(count.id);
	const { mutateAsync: updateLineAsync } = updateLine;
	const lineDialog = useDialogState<StockCountLine>();
	const { openEdit } = lineDialog;
	const [addOpen, setAddOpen] = useState(false);
	const [addPrefill, setAddPrefill] = useState<{
		key: number;
		value?: FoundLotPrefill;
	}>({ key: 0 });
	const [filter, setFilter] = useState<Filter>("all");
	const [q, setQ] = useState<string | undefined>();

	const onSave = useMemo(
		() => async (lineId: string, revision: number, qty: string) => {
			const { data } = await updateLineAsync({
				lineId,
				input: { revision, counted_qty_base: qty },
			});
			return data.lines.find((l) => l.id === lineId);
		},
		[updateLineAsync],
	);

	const lines = useMemo(() => {
		const term = q?.trim().toLowerCase();
		return count.lines.filter((l) => {
			if (filter === "uncounted" && l.counted_qty_base !== null) return false;
			if (
				filter === "diff" &&
				(l.diff_qty_base === null || Number(l.diff_qty_base) === 0)
			)
				return false;
			if (!term) return true;
			return [l.item.code, l.item.name, l.lot.lot_code, binPath(l.bin)].some(
				(s) => s.toLowerCase().includes(term),
			);
		});
	}, [count.lines, filter, q]);

	const resolveScan = useScanResolver();
	const [scannerOpen, setScannerOpen] = useState(false);
	const [cumulative, setCumulative] = useState(false);
	const [countBin, setCountBin] = useState<{ id: string; code: string }>();

	const onScan = async (code: string): Promise<ScanFeedback> => {
		const result = await resolveScan(code);
		if (result.kind === "BIN") {
			const problem = countScopeProblem(count, result.bin);
			if (problem) return { tone: "error", text: problem };
			setCountBin({ id: result.bin.id, code: result.code });
			return {
				tone: "ok",
				text: `Đang đếm vị trí ${result.code} — quét nhãn thùng / lô`,
				keepOpen: true,
			};
		}
		if (result.kind !== "PACKAGE" && result.kind !== "LOT")
			return (
				wrongKind(result, ["PACKAGE", "LOT"]) ?? {
					tone: "error",
					text: "Cần quét nhãn thùng / lô",
				}
			);
		const lot = result.lot;
		const problem = lotProblem(lot, {});
		if (problem) return { tone: "error", text: problem };
		const matches = count.lines.filter(
			(l) => l.lot.id === lot.id && (!countBin || l.bin.id === countBin.id),
		);
		if (matches.length > 1)
			return {
				tone: "error",
				text: `Lô ${lot.lot_code} có ở ${matches.length} vị trí trong phiếu — quét nhãn vị trí trước`,
			};
		const line = matches[0];
		const pkg = result.kind === "PACKAGE" ? result.package : undefined;
		if (!line) {
			const inScope = lot.balances
				.map((b) => b.bin)
				.filter((b) => !countScopeProblem(count, b));
			const bin = countBin
				? (inScope.find((b) => b.id === countBin.id) ??
					count.lines.find((l) => l.bin.id === countBin.id)?.bin ??
					null)
				: inScope.length === 1
					? (inScope[0] ?? null)
					: null;
			setScannerOpen(false);
			setAddPrefill((p) => ({
				key: p.key + 1,
				value: {
					lot,
					bin,
					counted: pkg?.qty_base,
					packageCode: pkg?.package_code,
				},
			}));
			setAddOpen(true);
			return {
				tone: "warn",
				text: `Lô ${lot.lot_code} không có trong danh sách đếm — thêm lô tìm thấy`,
			};
		}
		if (!cumulative || !pkg) {
			setScannerOpen(false);
			openEdit(line);
			return { tone: "ok", text: `Dòng ${line.line_no} · ${lot.lot_code}` };
		}
		try {
			const { data } = await scanPackage.mutateAsync({
				package_code: pkg.package_code,
				storage_bin_id: line.bin.id,
			});
			return {
				tone: "ok",
				text: `Dòng ${data.line_no}: +${formatNumber(data.qty_base)} → ${formatNumber(data.counted_qty_base)} ${line.item.base_uom_code}`,
			};
		} catch (error) {
			if (isFetchAPIError(error) && error.status === 409)
				return { tone: "warn", text: getErrorMessage(error) };
			throw error;
		}
	};

	const columns = useMemo(
		() =>
			col.columns([
				col.accessor("line_no", {
					header: "#",
					meta: {
						className: "w-10 text-muted-foreground",
						headerClassName: "w-10",
					},
				}),
				col.display({
					id: "item",
					header: "Hàng hoá",
					cell: ({ row: { original: line } }) => (
						<ItemCell item={line.item} notes={line.notes} />
					),
				}),
				col.display({
					id: "lot",
					header: "Lô",
					cell: ({ row: { original: line } }) => <LotCell lot={line.lot} />,
				}),
				col.display({
					id: "bin",
					header: "Vị trí",
					cell: ({ row: { original: line } }) => <BinCell bin={line.bin} />,
				}),
				...(showBook
					? [
							col.display({
								id: "book",
								header: "Tồn sổ",
								meta: {
									className: "text-right whitespace-nowrap tabular-nums",
									headerClassName: "text-right",
								},
								cell: ({ row: { original: line } }) =>
									line.system_qty_base === null
										? "—"
										: `${formatNumber(line.system_qty_base)} ${line.item.base_uom_code}`,
							}),
						]
					: []),
				col.display({
					id: "counted",
					header: "Số đếm",
					meta: {
						className: "text-right whitespace-nowrap tabular-nums",
						headerClassName: "text-right",
					},
					cell: ({ row: { original: line } }) =>
						canEdit ? (
							<CountQtyInput line={line} onSave={onSave} />
						) : line.counted_qty_base === null ? (
							<span className="text-muted-foreground">Chưa đếm</span>
						) : (
							`${formatNumber(line.counted_qty_base)} ${line.item.base_uom_code}`
						),
				}),
				...(showBook
					? [
							col.display({
								id: "diff",
								header: "Chênh lệch",
								meta: {
									className: "text-right",
									headerClassName: "text-right",
								},
								cell: ({ row: { original: line } }) =>
									line.diff_qty_base === null ? (
										<span className="text-muted-foreground">—</span>
									) : Number(line.diff_qty_base) === 0 ? (
										<span className="text-muted-foreground">Khớp</span>
									) : (
										<DeltaQty
											delta={line.diff_qty_base}
											uom={line.item.base_uom_code}
										/>
									),
							}),
						]
					: []),
				col.display({
					id: "counted_by",
					header: "Người đếm",
					meta: { className: "text-xs text-muted-foreground" },
					cell: ({ row: { original: line } }) =>
						line.counted_by && line.counted_at ? (
							<div className="whitespace-nowrap">
								<div>{line.counted_by.username ?? line.counted_by.email}</div>
								<div>{formatDateTime(line.counted_at)}</div>
							</div>
						) : (
							"—"
						),
				}),
				...(canEdit
					? [
							col.display({
								id: "actions",
								header: "",
								meta: { className: "w-10" },
								cell: ({ row: { original: line } }) => (
									<Button
										variant="ghost"
										size="icon-sm"
										aria-label={`Sửa ghi chú dòng ${line.line_no}`}
										onClick={() => openEdit(line)}
									>
										<PencilIcon />
									</Button>
								),
							}),
						]
					: []),
			]),
		[canEdit, onSave, openEdit, showBook],
	);

	const total = count.line_count;
	const counted = count.counted_line_count;
	const diffCount = count.lines.filter(
		(l) => l.diff_qty_base !== null && Number(l.diff_qty_base) !== 0,
	).length;

	return (
		<Card>
			<CardHeader className="flex flex-row items-start justify-between gap-4">
				<div className="min-w-0 flex-1 space-y-1.5">
					<CardTitle>Danh sách đếm</CardTitle>
					<CardDescription>
						Đã đếm {counted}/{total} dòng
						{showBook && counted > 0 && ` · ${diffCount} dòng lệch sổ`}
						{!showBook && " · Đếm mù: không hiện tồn sổ"}
						{" · "}Số lượng theo đơn vị cơ sở.
					</CardDescription>
					{total > 0 && (
						<div className="h-1.5 w-full max-w-md overflow-hidden rounded-full bg-muted">
							<div
								className={cn(
									"h-full rounded-full transition-all",
									counted === total
										? "bg-emerald-500 dark:bg-emerald-400"
										: "bg-primary",
								)}
								style={{ width: `${(counted / total) * 100}%` }}
							/>
						</div>
					)}
				</div>
				{canEdit && (
					<div className="flex flex-wrap items-center justify-end gap-2">
						<ContinuousScanSwitch
							id={`count-scan-${count.id}`}
							label="Cộng dồn theo thùng"
							checked={cumulative}
							onCheckedChange={setCumulative}
						/>
						<ScanButton onClick={() => setScannerOpen(true)} />
						<Button
							variant="outline"
							onClick={() => {
								setAddPrefill((p) => ({ key: p.key + 1 }));
								setAddOpen(true);
							}}
						>
							<PlusIcon />
							Thêm lô tìm thấy
						</Button>
					</div>
				)}
			</CardHeader>
			<CardContent className="space-y-4">
				<div className="flex flex-wrap items-center gap-2">
					<Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
						<TabsList>
							<TabsTrigger value="all">Tất cả</TabsTrigger>
							<TabsTrigger value="uncounted">
								Chưa đếm ({total - counted})
							</TabsTrigger>
							{showBook && <TabsTrigger value="diff">Lệch sổ</TabsTrigger>}
						</TabsList>
					</Tabs>
					<SearchInput
						className="w-full sm:w-64"
						value={q}
						onChange={setQ}
						placeholder="Tìm hàng, lô, vị trí..."
					/>
				</div>
				<DataTable
					columns={columns}
					data={lines}
					getRowId={(line) => line.id}
					emptyMessage={
						count.lines.length === 0
							? "Phạm vi không có lô nào còn tồn sổ. Thêm lô tìm thấy nếu có hàng trên kệ."
							: "Không có dòng nào khớp bộ lọc."
					}
				/>
			</CardContent>

			<CountLineDialog
				key={lineDialog.key}
				open={lineDialog.open}
				onOpenChange={lineDialog.onOpenChange}
				count={count}
				line={lineDialog.target}
			/>
			<AddFoundLotDialog
				key={addPrefill.key}
				open={addOpen}
				onOpenChange={setAddOpen}
				count={count}
				prefill={addPrefill.value}
			/>
			{canEdit && (
				<ScannerDialog
					open={scannerOpen}
					onOpenChange={setScannerOpen}
					mode={cumulative ? "multi" : "single"}
					title={cumulative ? "Đếm cộng dồn theo thùng" : "Quét để đếm"}
					description={
						<>
							{countBin
								? `Đang đếm vị trí ${countBin.code}. `
								: "Quét nhãn vị trí trước nếu một lô nằm nhiều chỗ. "}
							{cumulative
								? "Mỗi nhãn thùng cộng SL thùng vào số đếm của dòng; mỗi thùng chỉ cộng một lần, kể cả khi nhiều người cùng quét. Nhập 0 ở dòng để quét lại từ đầu."
								: "Quét nhãn thùng / lô để mở dòng đếm."}
						</>
					}
					onScan={onScan}
				/>
			)}
		</Card>
	);
}
