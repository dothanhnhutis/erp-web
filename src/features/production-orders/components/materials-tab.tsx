import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import type { RowSelectionState } from "@tanstack/react-table";
import { LockIcon, PackageMinusIcon } from "lucide-react";
import { useMemo, useState } from "react";
import type {
	MaterialShortage,
	OrderMaterial,
	ProductionOrderDetail,
} from "#/api/production-order-api";
import {
	createDataTableColumns,
	DataTable,
	type DataTableColumnDef,
	selectionColumn,
} from "#/components/common/data-table";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import { rateToPercent } from "#/features/boms/constants";
import { ItemCell } from "#/features/stock-docs/components/line-cells";
import { useCreateIssue } from "#/features/stock-issues/hooks";
import { numberCell } from "#/features/stock-reports/components/stock-card-table";
import { getErrorMessage } from "#/lib/form-errors";
import { formatNumber } from "#/lib/format";
import { sameDecimal } from "#/lib/master-data";
import { issueQtyOf, pickMaterialLines } from "../material-picks";
import { orderMaterialsQueryOptions } from "../queries";
import { ReserveDialog } from "./reserve-dialog";

const col = createDataTableColumns<OrderMaterial>();
const num = (v: string | null) =>
	v === null ? "—" : sameDecimal(v, "0") ? "" : formatNumber(v);

const baseColumns = col.columns([
	col.accessor("line_no", {
		header: "#",
		meta: { className: "w-10 text-muted-foreground tabular-nums" },
	}),
	col.display({
		id: "item",
		header: "Hàng",
		cell: ({ row: { original: m } }) => (
			<div className="space-y-1">
				<ItemCell item={m.item} />
				<div className="flex flex-wrap gap-1">
					{!m.is_stock_tracked && (
						<Badge variant="secondary">Không quản lý tồn</Badge>
					)}
					{m.is_lot_managed && <Badge variant="outline">Theo lô</Badge>}
				</div>
			</div>
		),
	}),
	col.display({
		id: "uom",
		header: "ĐVT",
		meta: { className: "text-muted-foreground" },
		cell: ({ row: { original: m } }) => m.item.base_uom_code,
	}),
	col.accessor("standard_qty_base", {
		header: "Định mức",
		meta: numberCell,
		cell: ({ getValue }) => formatNumber(getValue()),
	}),
	col.accessor("scrap_rate", {
		header: "Hao hụt",
		meta: numberCell,
		cell: ({ getValue }) =>
			rateToPercent(getValue()) ? `${rateToPercent(getValue())}%` : "",
	}),
	col.accessor("required_qty_base", {
		header: "Cần xuất",
		meta: { ...numberCell, className: `${numberCell.className} font-medium` },
		cell: ({ getValue }) => formatNumber(getValue()),
	}),
	col.accessor("issued_qty_base", {
		header: "Đã xuất",
		meta: numberCell,
		cell: ({ getValue }) => num(getValue()),
	}),
	col.accessor("returned_qty_base", {
		header: "Đã trả",
		meta: numberCell,
		cell: ({ getValue }) => num(getValue()),
	}),
	col.accessor("remaining_qty_base", {
		header: "Còn phải xuất",
		meta: numberCell,
		cell: ({ row: { original: m } }) =>
			!m.is_stock_tracked ? (
				"—"
			) : sameDecimal(m.remaining_qty_base, "0") ? (
				<span className="text-emerald-700 dark:text-emerald-400">Đủ</span>
			) : (
				<span className="text-amber-700 dark:text-amber-400">
					{formatNumber(m.remaining_qty_base)}
				</span>
			),
	}),
]);

/** Sau khi hoàn thành: lượng dùng / hỏng đã khai */
const usageColumns = col.columns([
	col.accessor("used_qty_base", {
		header: "Dùng",
		meta: numberCell,
		cell: ({ getValue }) => num(getValue()),
	}),
	col.accessor("damaged_qty_base", {
		header: "Hỏng",
		meta: numberCell,
		cell: ({ getValue }) => num(getValue()),
	}),
	col.accessor("variance_notes", {
		header: "Ghi chú lệch",
		meta: { className: "max-w-60 text-xs text-muted-foreground" },
		cell: ({ getValue }) => getValue() ?? "",
	}),
]);

/** Lượng đang giữ / thiếu theo hàng (tình hình nguyên vật liệu, tính lại mỗi lần mở) */
const shortageColumns = (shortages: Map<string, MaterialShortage>) =>
	col.columns([
		col.display({
			id: "reserved",
			header: "Đang giữ",
			meta: numberCell,
			cell: ({ row: { original: m } }) => {
				const s = shortages.get(m.item.id);
				return s ? num(s.reserved_qty_base) : "";
			},
		}),
		col.display({
			id: "short",
			header: "Thiếu",
			meta: { ...numberCell, className: `${numberCell.className} font-medium` },
			cell: ({ row: { original: m } }) => {
				const s = shortages.get(m.item.id);
				if (!s) return "";
				return sameDecimal(s.short_qty_base, "0") ? (
					""
				) : (
					<span
						className="text-destructive"
						title={`Còn dùng được (chưa ai giữ): ${formatNumber(s.available_qty_base)}`}
					>
						{formatNumber(s.short_qty_base)}
					</span>
				);
			},
		}),
	]);

/** Dòng chọn được để xuất / giữ: hàng quản lý tồn còn phải xuất */
const selectable = (m: OrderMaterial) =>
	m.is_stock_tracked && Number(m.remaining_qty_base) > 0;

function MaterialsTable({
	materials,
	columns,
	selection,
	onSelectionChange,
}: {
	materials: OrderMaterial[];
	columns: DataTableColumnDef<OrderMaterial>[];
	selection?: RowSelectionState;
	onSelectionChange?: (next: RowSelectionState) => void;
}) {
	return (
		<DataTable
			columns={columns}
			data={materials}
			getRowId={(m) => m.id}
			rowSelection={selection}
			onRowSelectionChange={
				onSelectionChange &&
				((next) => {
					// Nhiều bảng (theo pha) dùng chung một vùng chọn: chỉ đổi các dòng của bảng này
					const merged = { ...selection };
					for (const m of materials)
						if (next[m.id]) merged[m.id] = true;
						else delete merged[m.id];
					onSelectionChange(merged);
				})
			}
			enableRowSelection={onSelectionChange ? selectable : undefined}
			emptyMessage="Không có dòng định mức"
		/>
	);
}

/**
 * Định mức của lệnh theo pha (đơn vị chính của hàng) kèm lượng đang giữ / thiếu. Lệnh đã phát /
 * đang SX: chọn nhiều dòng → tạo phiếu xuất (lô FEFO, ưu tiên lô đã giữ) hoặc giữ hàng.
 */
export function MaterialsTab({ order }: { order: ProductionOrderDetail }) {
	const active = order.status === "RELEASED" || order.status === "IN_PROGRESS";
	const canIssue = usePermission("STOCK_ISSUE_CREATE");
	const canReserve = usePermission("PRODUCTION_ORDER_RELEASE");
	const selecting = active && (canIssue || canReserve);
	const shortageQuery = useQuery({
		...orderMaterialsQueryOptions(order.id),
		enabled: active,
	});
	const shortages = useMemo(
		() => new Map((shortageQuery.data ?? []).map((s) => [s.item.id, s])),
		[shortageQuery.data],
	);
	const [selection, setSelection] = useState<RowSelectionState>({});
	const selected = order.materials.filter(
		(m) => selection[m.id] && selectable(m),
	);
	const [reserveOpen, setReserveOpen] = useState(false);
	const [creating, setCreating] = useState(false);
	const createIssue = useCreateIssue();
	const navigate = useNavigate();

	const columns = useMemo(
		() => [
			...(selecting ? [selectionColumn<OrderMaterial>()] : []),
			...baseColumns,
			...(active ? shortageColumns(shortages) : []),
			...(order.status === "COMPLETED" ? usageColumns : []),
		],
		[selecting, active, shortages, order.status],
	);

	if (order.status === "DRAFT")
		return (
			<Card>
				<CardContent className="py-10 text-center text-sm text-muted-foreground">
					Định mức được chụp từ công thức v{order.bom_version} khi phát lệnh.
				</CardContent>
			</Card>
		);

	const createIssueFromSelection = async () => {
		setCreating(true);
		try {
			const { lines, problems } = await pickMaterialLines(
				order.id,
				selected.map((m) => ({
					material: m,
					qty: issueQtyOf(m.remaining_qty_base),
				})),
			);
			if (lines.length === 0) {
				toast.add({
					type: "error",
					title: "Không có tồn để xuất",
					description: problems.join("; ") || undefined,
				});
				return;
			}
			const { data } = await createIssue.mutateAsync({
				issue_type: "PRODUCTION",
				production_order_id: order.id,
				lines,
			});
			toast.add({
				type: problems.length > 0 ? "warning" : "success",
				title: `Đã tạo phiếu xuất ${data.issue_number} (${data.lines.length} dòng)`,
				description:
					problems.length > 0 ? `Chưa đủ: ${problems.join("; ")}` : undefined,
			});
			setSelection({});
			await navigate({
				to: "/stock-issues/$issueId",
				params: { issueId: data.id },
			});
		} catch (error) {
			toast.add({ type: "error", title: getErrorMessage(error) });
		} finally {
			setCreating(false);
		}
	};

	const shortCount = [...shortages.values()].filter(
		(s) => !sameDecimal(s.short_qty_base, "0"),
	).length;
	const table = (materials: OrderMaterial[]) => (
		<MaterialsTable
			materials={materials}
			columns={columns}
			selection={selecting ? selection : undefined}
			onSelectionChange={selecting ? setSelection : undefined}
		/>
	);

	return (
		<div className="space-y-6">
			{active && (
				<Card>
					<CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
						<div className="space-y-1.5">
							<CardTitle>Nguyên vật liệu</CardTitle>
							<CardDescription>
								{shortCount > 0 ? `${shortCount} hàng còn thiếu tồn. ` : ""}
								Chọn các dòng còn phải xuất rồi tạo phiếu xuất (lô theo FEFO, ưu
								tiên lô đang giữ) hoặc giữ hàng một lần.
							</CardDescription>
						</div>
						{selecting && (
							<div className="flex flex-wrap gap-2">
								{canReserve && (
									<Button
										variant="outline"
										disabled={selected.length === 0}
										onClick={() => setReserveOpen(true)}
									>
										<LockIcon />
										Giữ hàng{selected.length > 0 && ` (${selected.length})`}
									</Button>
								)}
								{canIssue && (
									<Button
										disabled={selected.length === 0 || creating}
										onClick={createIssueFromSelection}
									>
										<PackageMinusIcon />
										Tạo phiếu xuất
										{selected.length > 0 && ` (${selected.length})`}
									</Button>
								)}
							</div>
						)}
					</CardHeader>
				</Card>
			)}
			{order.production_type === "PACKAGING" || order.phases.length === 0 ? (
				<Card>
					<CardHeader>
						<CardTitle>Định mức</CardTitle>
					</CardHeader>
					<CardContent>{table(order.materials)}</CardContent>
				</Card>
			) : (
				order.phases.map((phase) => (
					<Card key={phase.id}>
						<CardHeader>
							<CardTitle>
								<span className="font-mono">Pha {phase.code}</span> ·{" "}
								{phase.name}
							</CardTitle>
							{phase.instructions && (
								<CardDescription className="whitespace-pre-line">
									{phase.instructions}
								</CardDescription>
							)}
						</CardHeader>
						<CardContent>
							{table(
								order.materials.filter((m) => m.phase_code === phase.code),
							)}
						</CardContent>
					</Card>
				))
			)}
			{active && canReserve && (
				<ReserveDialog
					open={reserveOpen}
					onOpenChange={setReserveOpen}
					order={order}
					itemIds={selected.map((m) => m.item.id)}
					autoSuggest
				/>
			)}
		</div>
	);
}
