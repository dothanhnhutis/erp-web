import type { UseQueryResult } from "@tanstack/react-query";
import type { InvoiceMatch, MatchLine } from "#/api/vendor-invoice-api";
import {
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { ItemCell } from "#/features/stock-docs/components/line-cells";
import { formatNumber, formatPrice } from "#/lib/format";
import { cn } from "#/lib/utils";
import { describeMatchIssue, signedPct } from "../constants";

const col = createDataTableColumns<MatchLine>();
const right = {
	className: "text-right whitespace-nowrap",
	headerClassName: "text-right",
};

function PriceDiff({
	label,
	pct,
	warn,
}: {
	label: string;
	pct: string | null;
	warn: boolean;
}) {
	if (pct === null || Number(pct) === 0) return null;
	return (
		<div
			className={cn(
				"text-xs text-muted-foreground",
				warn && "text-amber-700 dark:text-amber-400",
			)}
		>
			{signedPct(pct)} so với {label}
		</div>
	);
}

const columns = col.columns([
	col.accessor("line_no", {
		header: "#",
		meta: { className: "w-10 text-muted-foreground", headerClassName: "w-10" },
	}),
	col.display({
		id: "item",
		header: "Hàng hoá",
		cell: ({ row: { original: line } }) => <ItemCell item={line.item} />,
	}),
	col.display({
		id: "po",
		header: "Phiếu mua hàng",
		meta: right,
		cell: ({
			row: {
				original: { po_line: po, gr_currency: currency },
			},
		}) =>
			po ? (
				<>
					<div className="font-mono text-xs">
						{po.po_number} #{po.line_no}
					</div>
					<div>
						{formatNumber(po.ordered_qty)} {po.uom_code}
					</div>
					<div className="text-xs text-muted-foreground">
						Giá đơn mua {formatPrice(po.unit_price, currency)}
					</div>
				</>
			) : (
				<span className="text-muted-foreground">—</span>
			),
	}),
	col.display({
		id: "gr",
		header: "Phiếu nhập",
		meta: right,
		cell: ({ row: { original: line } }) => (
			<>
				<div className="font-mono text-xs">
					{line.gr_line.gr_number} #{line.gr_line.line_no}
				</div>
				<div>
					{formatNumber(line.gr_line.received_qty)} {line.uom_code}
				</div>
				<div className="text-xs text-muted-foreground">
					Giá nhập {formatPrice(line.gr_line.unit_cost, line.gr_currency)}
				</div>
			</>
		),
	}),
	col.accessor("invoiced_elsewhere_qty", {
		header: "Đã lập HĐ khác",
		meta: right,
		cell: ({ row: { original: line } }) =>
			Number(line.invoiced_elsewhere_qty) === 0 ? (
				<span className="text-muted-foreground">—</span>
			) : (
				`${formatNumber(line.invoiced_elsewhere_qty)} ${line.uom_code}`
			),
	}),
	col.display({
		id: "invoice",
		header: "Hoá đơn này",
		meta: right,
		cell: ({ row: { original: line } }) => (
			<>
				<div className="font-medium">
					{formatNumber(line.qty)} {line.uom_code}
				</div>
				<div className="text-xs text-muted-foreground">
					Giá hoá đơn {formatNumber(line.unit_price)}
				</div>
				<PriceDiff
					label="đơn mua"
					pct={line.po_price_diff_pct}
					warn={line.issues.some((i) => i.code === "PO_PRICE_VARIANCE")}
				/>
				<PriceDiff
					label="phiếu nhập"
					pct={line.price_diff_pct}
					warn={line.issues.some((i) => i.code === "PRICE_VARIANCE")}
				/>
			</>
		),
	}),
	col.display({
		id: "issues",
		header: "Kết quả",
		meta: { className: "min-w-48" },
		cell: ({ row: { original: line } }) =>
			line.issues.length === 0 ? (
				<span className="text-sm text-emerald-700 dark:text-emerald-400">
					Khớp
				</span>
			) : (
				<ul className="space-y-0.5 text-xs">
					{line.issues.map((issue) => (
						<li
							key={issue.code}
							className={
								issue.blocking
									? "text-destructive"
									: "text-amber-700 dark:text-amber-400"
							}
						>
							{describeMatchIssue(issue, line.uom_code)}
						</li>
					))}
				</ul>
			),
	}),
]);

export function matchSummary(match: InvoiceMatch) {
	if (match.blocked)
		return {
			tone: "danger" as const,
			text: "Có dòng vi phạm (chữ đỏ trong bảng): sửa hoặc xoá dòng đó trước khi gửi ghi sổ.",
		};
	if (match.match_status === "VARIANCE")
		return {
			tone: "warning" as const,
			text: "Có lệch giá / lượng so với phiếu nhập hoặc PO (chữ vàng). Gửi ghi sổ sẽ chuyển hoá đơn sang chờ duyệt, trừ khi người gửi có quyền duyệt và không phải người lập.",
		};
	return {
		tone: "success" as const,
		text: "Hoá đơn khớp phiếu nhập và PO trong dung sai cho phép.",
	};
}

const toneClass = {
	danger:
		"border-red-300 bg-red-50 text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200",
	warning:
		"border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200",
	success:
		"border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200",
};

export function ViMatchCard({
	match,
}: {
	match: UseQueryResult<InvoiceMatch>;
}) {
	const summary = match.data ? matchSummary(match.data) : null;
	return (
		<Card>
			<CardHeader>
				<CardTitle>Đối chiếu PO – phiếu nhập – hoá đơn</CardTitle>
				<CardDescription>
					So từng dòng hàng với dòng PO (lượng đặt, giá đặt) và dòng phiếu nhập
					(lượng nhận, đơn giá nhập). Dòng phí không đối chiếu.
				</CardDescription>
			</CardHeader>
			<CardContent className="space-y-4">
				{summary && match.data && match.data.lines.length > 0 && (
					<div
						className={cn(
							"rounded-2xl border px-4 py-3 text-sm",
							toneClass[summary.tone],
						)}
					>
						{summary.text}
					</div>
				)}
				<DataTable
					columns={columns}
					data={match.data?.lines}
					getRowId={(line) => line.line_id}
					isLoading={match.isPending}
					isFetching={match.isFetching}
					error={match.error}
					onRetry={() => match.refetch()}
					emptyMessage="Hoá đơn chưa có dòng hàng nào."
				/>
			</CardContent>
		</Card>
	);
}
