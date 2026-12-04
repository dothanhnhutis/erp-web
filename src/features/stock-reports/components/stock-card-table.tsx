import type { StockCardEntry, StockTotals } from "#/api/stock-types";
import {
	createDataTableColumns,
	type DataTableColumnDef,
} from "#/components/common/data-table";
import { DocLink } from "#/features/stock-docs/components/doc-link";
import { BinCell, LotCell } from "#/features/stock-docs/components/line-cells";
import { formatDateTime, formatMoney, formatNumber } from "#/lib/format";
import { sameDecimal } from "#/lib/master-data";
import { movementTypeMap } from "../constants";

const col = createDataTableColumns<StockCardEntry>();
export const numberCell = {
	className: "text-right whitespace-nowrap tabular-nums",
	headerClassName: "text-right",
};
/** Số 0 để trống cho bảng dễ đọc */
const blankZero = (v: string) => (sameDecimal(v, "0") ? "" : formatNumber(v));

/**
 * Cột thẻ kho (của hàng hoặc của lô): nghiệp vụ + chứng từ, nhập / xuất, tồn luỹ kế. Bút toán
 * điều chỉnh giá vốn không có lượng → cột giá trị hiện phần chênh lệch.
 */
export function stockCardColumns({
	showLot,
}: {
	showLot: boolean;
}): DataTableColumnDef<StockCardEntry>[] {
	return col.columns([
		col.accessor("movement_at", {
			header: "Thời điểm",
			meta: { className: "whitespace-nowrap" },
			cell: ({ getValue }) => formatDateTime(getValue()),
		}),
		col.display({
			id: "type",
			header: "Nghiệp vụ",
			cell: ({ row: { original: e } }) => (
				<div className="min-w-0">
					<div className="whitespace-nowrap">
						{movementTypeMap[e.movement_type].label}
						{e.reverses_movement_id && (
							<span className="text-xs text-muted-foreground"> (đảo)</span>
						)}
					</div>
					<div className="text-xs">
						<DocLink doc={e.document} showKind={false} />
					</div>
				</div>
			),
		}),
		...(showLot
			? [
					col.display({
						id: "lot",
						header: "Lô",
						cell: ({ row: { original: e } }) => <LotCell lot={e.lot} />,
					}),
				]
			: []),
		col.display({
			id: "bin",
			header: "Vị trí",
			cell: ({ row: { original: e } }) => <BinCell bin={e.bin} />,
		}),
		col.accessor("in_qty", {
			header: "Nhập",
			meta: numberCell,
			cell: ({ getValue }) => blankZero(getValue()),
		}),
		col.accessor("out_qty", {
			header: "Xuất",
			meta: numberCell,
			cell: ({ getValue }) => blankZero(getValue()),
		}),
		col.accessor("balance_qty", {
			header: "Tồn",
			meta: { ...numberCell, className: `${numberCell.className} font-medium` },
			cell: ({ getValue }) => formatNumber(getValue()),
		}),
		col.accessor("value_vnd", {
			header: "Giá trị",
			meta: numberCell,
			cell: ({ row: { original: e } }) =>
				formatMoney(
					sameDecimal(e.adjust_value, "0") ? e.value_vnd : e.adjust_value,
					"VND",
				),
		}),
		col.accessor("balance_value", {
			header: "Giá trị tồn",
			meta: numberCell,
			cell: ({ getValue }) => formatMoney(getValue(), "VND"),
		}),
		col.display({
			id: "by",
			header: "Người ghi",
			meta: { className: "text-xs text-muted-foreground whitespace-nowrap" },
			cell: ({ row: { original: e } }) =>
				e.created_by.username ?? e.created_by.email,
		}),
	]);
}

/** Dải tổng: đầu kỳ / nhập / xuất / (điều chỉnh giá) / cuối kỳ */
export function StockTotalsRow({
	totals,
	base,
}: {
	totals: StockTotals;
	/** ĐVT cơ sở của hàng */
	base: string;
}) {
	const items = [
		{ label: "Đầu kỳ", qty: totals.opening_qty, value: totals.opening_value },
		{ label: "Nhập", qty: totals.in_qty, value: totals.in_value },
		{ label: "Xuất", qty: totals.out_qty, value: totals.out_value },
		...(sameDecimal(totals.adjust_value, "0")
			? []
			: [{ label: "Điều chỉnh giá", qty: null, value: totals.adjust_value }]),
		{ label: "Cuối kỳ", qty: totals.closing_qty, value: totals.closing_value },
	];
	return (
		<div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
			{items.map((item) => (
				<div key={item.label} className="rounded-2xl border p-3">
					<div className="text-xs text-muted-foreground">{item.label}</div>
					{item.qty !== null && (
						<div className="mt-1 font-medium tabular-nums">
							{formatNumber(item.qty)} {base}
						</div>
					)}
					<div className="text-xs text-muted-foreground tabular-nums">
						{formatMoney(item.value, "VND")}
					</div>
				</div>
			))}
		</div>
	);
}
