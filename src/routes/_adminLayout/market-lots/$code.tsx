import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { MegaphoneIcon } from "lucide-react";
import * as z from "zod";
import type { LotTrace, TraceLot } from "#/api/lot-api";
import { CodeName } from "#/components/common/code-name";
import {
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { NameCell } from "#/components/common/name-cell";
import { PageHeader } from "#/components/common/page-header";
import { StatusBadge } from "#/components/common/status-badge";
import { buttonVariants } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { requirePermission } from "#/features/auth/guards";
import { CustomerLink } from "#/features/customers/components/customer-link";
import { TraceTree } from "#/features/lots/components/lot-trace-tab";
import { marketLotDetailQueryOptions } from "#/features/market-lots/queries";
import { DocLink } from "#/features/stock-docs/components/doc-link";
import { binPath } from "#/features/stock-docs/components/line-cells";
import { issueTypeLabels, lotStatusMap } from "#/features/stock-docs/constants";
import { formatDate, formatDateTime, formatNumber } from "#/lib/format";
import { idSearchSchema } from "#/lib/list-search";
import { formatPartialDate } from "#/lib/partial-date";
import { cn } from "#/lib/utils";

export const Route = createFileRoute("/_adminLayout/market-lots/$code")({
	validateSearch: z.object({ item_id: idSearchSchema }),
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_VIEW"),
	loaderDeps: ({ search }) => ({ itemId: search.item_id }),
	loader: ({ context, params, deps }) =>
		context.queryClient.ensureQueryData(
			marketLotDetailQueryOptions(params.code, deps.itemId),
		),
	component: MarketLotDetailPage,
});

type Batch = TraceLot & { order?: LotTrace["production_orders"][number] };

type Sale = NonNullable<TraceLot["distributions"]>[number] & {
	lot: TraceLot;
};

const batchCol = createDataTableColumns<Batch>();
const batchColumns = batchCol.columns([
	batchCol.accessor("lot_code", {
		header: "Lô nội bộ (mẻ)",
		meta: { className: "font-mono text-sm whitespace-nowrap" },
		cell: ({ row: { original: b } }) => (
			<Link
				to="/lots/$lotId"
				params={{ lotId: b.id }}
				className="hover:underline"
			>
				{b.lot_code}
			</Link>
		),
	}),
	batchCol.display({
		id: "order",
		header: "Lệnh sản xuất",
		meta: { className: "whitespace-nowrap" },
		cell: ({ row: { original: b } }) =>
			b.order ? (
				<div>
					<Link
						to="/production-orders/$orderId"
						params={{ orderId: b.order.id }}
						className="font-mono hover:underline"
					>
						{b.order.order_number}
					</Link>
					{b.order.completed_at && (
						<div className="text-xs text-muted-foreground">
							Hoàn thành {formatDateTime(b.order.completed_at)}
						</div>
					)}
				</div>
			) : (
				"—"
			),
	}),
	batchCol.display({
		id: "item",
		header: "Hàng hoá",
		cell: ({ row: { original: b } }) => (
			<NameCell name={b.item.name} code={b.item.code} />
		),
	}),
	batchCol.accessor("status", {
		header: "QC",
		cell: ({ getValue }) => (
			<StatusBadge status={getValue()} map={lotStatusMap} />
		),
	}),
	batchCol.display({
		id: "dates",
		header: "NSX / HSD",
		meta: { className: "whitespace-nowrap" },
		cell: ({ row: { original: b } }) => (
			<span className={cn(b.is_expired && "text-destructive")}>
				{formatDate(b.mfg_date)} / {formatPartialDate(b.expiry_date)}
			</span>
		),
	}),
	batchCol.display({
		id: "sold",
		header: "Đã xuất bán",
		meta: {
			className: "text-right whitespace-nowrap",
			headerClassName: "text-right",
		},
		cell: ({ row: { original: b } }) =>
			`${formatNumber(
				(b.distributions ?? [])
					.filter((d) => d.issue_type === "SALE")
					.reduce((sum, d) => sum + Number(d.qty_base), 0),
			)} ${b.item.base_uom_code}`,
	}),
	batchCol.display({
		id: "on_hand",
		header: "Tồn",
		meta: { className: "whitespace-nowrap" },
		cell: ({ row: { original: b } }) => (
			<div className="text-right">
				<div>
					{formatNumber(b.qty_base)} {b.item.base_uom_code}
				</div>
				{b.balances && b.balances.length > 0 && (
					<div className="text-xs text-muted-foreground">
						{b.balances
							.map((x) => `${binPath(x.bin)} ${formatNumber(x.qty_base)}`)
							.join(" · ")}
					</div>
				)}
			</div>
		),
	}),
]);

const saleCol = createDataTableColumns<Sale>();
const saleColumns = saleCol.columns([
	saleCol.accessor("issued_at", {
		header: "Ngày xuất",
		meta: { className: "whitespace-nowrap" },
		cell: ({ getValue }) => formatDateTime(getValue()),
	}),
	saleCol.display({
		id: "issue",
		header: "Phiếu xuất",
		meta: { className: "whitespace-nowrap" },
		cell: ({ row: { original: d } }) => (
			<div>
				<DocLink doc={d.issue} showKind={false} />
				<div className="text-xs text-muted-foreground">
					{issueTypeLabels[d.issue_type]}
				</div>
			</div>
		),
	}),
	saleCol.display({
		id: "party",
		header: "Xuất cho",
		cell: ({ row: { original: d } }) =>
			d.customer ? (
				<NameCell
					name={<CustomerLink customer={d.customer} />}
					code={d.customer.code}
				/>
			) : d.vendor ? (
				<NameCell name={d.vendor.name} code={d.vendor.code} />
			) : (
				(d.counterparty ?? "—")
			),
	}),
	saleCol.display({
		id: "lot",
		header: "Mẻ",
		meta: { className: "font-mono text-sm whitespace-nowrap" },
		cell: ({ row: { original: d } }) => d.lot.lot_code,
	}),
	saleCol.display({
		id: "qty",
		header: "Số lượng",
		meta: {
			className: "text-right whitespace-nowrap",
			headerClassName: "text-right",
		},
		cell: ({ row: { original: d } }) =>
			`${formatNumber(d.qty_base)} ${d.lot.item.base_uom_code}`,
	}),
]);

function MarketLotDetailPage() {
	const { code } = Route.useParams();
	const { item_id } = Route.useSearch();
	const { data } = useSuspenseQuery(marketLotDetailQueryOptions(code, item_id));
	const { trace } = data;
	const orders = new Map(trace.production_orders.map((o) => [o.id, o]));
	const batches: Batch[] = trace.lots
		.filter((l) => l.depth === 0)
		.map((l) => ({
			...l,
			order: l.production_order_id
				? orders.get(l.production_order_id)
				: undefined,
		}));
	const sales: Sale[] = batches
		.flatMap((lot) => (lot.distributions ?? []).map((d) => ({ ...d, lot })))
		.sort((a, b) => a.issued_at.localeCompare(b.issued_at));
	const hasSources = trace.lots.some((l) => l.depth > 0);

	return (
		<div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6">
			<PageHeader
				crumb={data.market_lot_code}
				back={{ to: "/market-lots", label: "Lô thị trường" }}
				title={
					<span>
						Lô thị trường{" "}
						<span className="font-mono">{data.market_lot_code}</span>
					</span>
				}
				description={`${batches.length} mẻ`}
				actions={
					<Link
						to="/market-lots/$code/recall"
						params={{ code: data.market_lot_code }}
						search={{ item_id }}
						className={buttonVariants({ variant: "outline" })}
					>
						<MegaphoneIcon />
						Thu hồi
					</Link>
				}
			/>

			<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
				{data.summaries.map((s) => (
					<Card key={s.item.id}>
						<CardHeader>
							<CardTitle className="text-base">
								<CodeName name={s.item.name} code={s.item.code} />
							</CardTitle>
							<CardDescription>
								{s.batch_count} mẻ · NSX{" "}
								{s.first_mfg_date === s.last_mfg_date
									? formatDate(s.first_mfg_date)
									: `${formatDate(s.first_mfg_date)} – ${formatDate(s.last_mfg_date)}`}
							</CardDescription>
						</CardHeader>
						<CardContent>
							<dl className="grid grid-cols-3 gap-2 text-sm">
								{(
									[
										["Đã sản xuất", s.produced_qty_base],
										["Đã xuất bán", s.sold_qty_base],
										["Tồn", s.on_hand_qty_base],
									] as const
								).map(([label, value]) => (
									<div key={label}>
										<dt className="text-xs text-muted-foreground">{label}</dt>
										<dd className="font-medium tabular-nums">
											{formatNumber(value)} {s.item.base_uom_code}
										</dd>
									</div>
								))}
							</dl>
						</CardContent>
					</Card>
				))}
			</div>

			<Card>
				<CardHeader>
					<CardTitle>Các mẻ</CardTitle>
					<CardDescription>
						Lô nội bộ dùng số lô thị trường này, mỗi lô từ một lệnh sản xuất.
					</CardDescription>
				</CardHeader>
				<CardContent>
					<DataTable
						columns={batchColumns}
						data={batches}
						getRowId={(b) => b.id}
						rowLink={(b) => ({ to: "/lots/$lotId", params: { lotId: b.id } })}
						emptyMessage="Không có mẻ nào"
					/>
				</CardContent>
			</Card>

			<Card>
				<CardHeader>
					<CardTitle>Đã xuất ra ngoài</CardTitle>
					<CardDescription>
						Phiếu xuất bán / trả / huỷ / mẫu từ các mẻ (không tính phiếu đã
						huỷ).
					</CardDescription>
				</CardHeader>
				<CardContent>
					<DataTable
						columns={saleColumns}
						data={sales}
						getRowId={(d) => `${d.issue.id}-${d.lot.id}`}
						emptyMessage="Chưa xuất mẻ nào ra ngoài"
					/>
				</CardContent>
			</Card>

			<Card>
				<CardHeader>
					<CardTitle>Truy ngược nguồn gốc</CardTitle>
					<CardDescription>
						Mỗi mẻ được làm từ lô bán thành phẩm / nguyên vật liệu nào, mua của
						ai.
					</CardDescription>
				</CardHeader>
				<CardContent className="space-y-4">
					{trace.truncated && (
						<div className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
							Chuỗi truy xuất quá dài nên đã bị cắt bớt. Mở chi tiết lô ở cấp
							sâu nhất để truy tiếp.
						</div>
					)}
					{hasSources ? (
						<TraceTree trace={trace} />
					) : (
						<p className="text-sm text-muted-foreground">
							Chưa có nguyên vật liệu nào được xuất cho các lệnh này.
						</p>
					)}
				</CardContent>
			</Card>
		</div>
	);
}
