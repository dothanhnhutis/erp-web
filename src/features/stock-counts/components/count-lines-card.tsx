import { CheckIcon, PencilIcon, PlusIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { StockCountDetail, StockCountLine } from "#/api/stock-count-api";
import {
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { SearchInput } from "#/components/common/search-input";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { Input } from "#/components/ui/input";
import { Spinner } from "#/components/ui/spinner";
import { Tabs, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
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
} from "./count-line-dialogs";

type Filter = "all" | "uncounted" | "diff";

/**
 * Ô nhập số đếm tại chỗ: lưu khi rời ô / Enter (Enter nhảy sang ô kế tiếp). Không xoá được số đã
 * đếm (để trống = giữ nguyên).
 */
function CountQtyInput({
	line,
	onSave,
}: {
	line: StockCountLine;
	onSave: (lineId: string, qty: string) => Promise<unknown>;
}) {
	const saved = line.counted_qty_base ?? "";
	const [value, setValue] = useState(saved);
	const [state, setState] = useState<"idle" | "saving" | "error">("idle");
	// Đồng bộ khi dữ liệu server đổi (vd sửa qua dialog)
	useEffect(() => setValue(saved), [saved]);

	const commit = async () => {
		const next = normalizeDecimal(value);
		if (!next) {
			setValue(saved);
			setState("idle");
			return;
		}
		if (!isValidDecimal(next, COUNT_QTY_LIMIT)) {
			setState("error");
			toast.add({ type: "error", title: COUNT_QTY_MESSAGE });
			return;
		}
		if (saved && sameDecimal(next, saved)) {
			setState("idle");
			return;
		}
		setState("saving");
		try {
			await onSave(line.id, next);
			setState("idle");
		} catch (error) {
			setState("error");
			toast.add({
				type: "error",
				title: `Dòng ${line.line_no}: ${getErrorMessage(error)}`,
			});
		}
	};

	return (
		<div className="flex items-center justify-end gap-1.5">
			<Input
				data-count-input
				value={value}
				inputMode="decimal"
				aria-label={`Số đếm dòng ${line.line_no}`}
				aria-invalid={state === "error" || undefined}
				placeholder="—"
				className="h-8 w-28 text-right tabular-nums"
				onChange={(e) => {
					setValue(e.target.value);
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
	);
}

const col = createDataTableColumns<StockCountLine>();

/**
 * Danh sách đếm (tạo khi bắt đầu đếm). Đang đếm: nhập số đếm tại chỗ, sửa ghi chú, thêm lô tìm
 * thấy; không xoá dòng. Đếm mù: người không có quyền ghi sổ kiểm kê không thấy tồn sổ / chênh lệch.
 */
export function CountLinesCard({ count }: { count: StockCountDetail }) {
	const counting = count.status === "COUNTING";
	const canEdit = usePermission("STOCK_COUNT_UPDATE") && counting;
	// BE ẩn tồn sổ / chênh lệch theo quyền này (đếm mù)
	const showBook = usePermission("STOCK_COUNT_POST");
	const { updateLine } = useCountMutations(count.id);
	const { mutateAsync: updateLineAsync } = updateLine;
	const lineDialog = useDialogState<StockCountLine>();
	const { openEdit } = lineDialog;
	const [addOpen, setAddOpen] = useState(false);
	const [filter, setFilter] = useState<Filter>("all");
	const [q, setQ] = useState<string | undefined>();

	const onSave = useMemo(
		() => (lineId: string, qty: string) =>
			updateLineAsync({ lineId, input: { counted_qty_base: qty } }),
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
					<Button variant="outline" onClick={() => setAddOpen(true)}>
						<PlusIcon />
						Thêm lô tìm thấy
					</Button>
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
				open={addOpen}
				onOpenChange={setAddOpen}
				count={count}
			/>
		</Card>
	);
}
