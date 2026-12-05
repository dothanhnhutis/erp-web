import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import * as z from "zod";
import type { CostAdjustment } from "#/api/vendor-invoice-api";
import {
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { DateRangeFilter } from "#/components/common/date-range-filter";
import { PageHeader } from "#/components/common/page-header";
import { Badge } from "#/components/ui/badge";
import { buttonVariants } from "#/components/ui/button";
import { requirePermission } from "#/features/auth/guards";
import { usePermission } from "#/features/auth/permissions";
import { ItemFilter } from "#/features/items/components/item-filter";
import { ItemCell, LotLink } from "#/features/stock-docs/components/line-cells";
import { SignedMoney } from "#/features/vendor-invoices/components/signed-money";
import { costAdjListQueryOptions } from "#/features/vendor-invoices/queries";
import { VendorFilter } from "#/features/vendors/components/vendor-filter";
import {
	formatDateTime,
	formatMoney,
	formatNumber,
	formatUnitCost,
} from "#/lib/format";
import {
	idSearchSchema,
	listSearchSchema,
	listSearchSetters,
} from "#/lib/list-search";

const dateSchema = z.iso.date().optional().catch(undefined);
const searchSchema = listSearchSchema.omit({ sort: true, q: true }).extend({
	lot_id: idSearchSchema,
	item_id: idSearchSchema,
	invoice_id: idSearchSchema,
	vendor_id: idSearchSchema,
	date_from: dateSchema,
	date_to: dateSchema,
});
type Search = z.infer<typeof searchSchema>;

export const Route = createFileRoute("/_adminLayout/cost-adjustments/")({
	validateSearch: searchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchQuery(costAdjListQueryOptions(deps));
	},
	component: CostAdjustmentsPage,
});

const right = {
	className: "text-right whitespace-nowrap",
	headerClassName: "text-right",
};

const col = createDataTableColumns<CostAdjustment>();
const columns = col.columns([
	col.accessor("adjusted_at", {
		header: "Thời điểm",
		meta: { className: "whitespace-nowrap" },
		cell: ({ row: { original: adj } }) => (
			<>
				{formatDateTime(adj.adjusted_at)}
				{adj.reverses_adjustment_id && (
					<div>
						<Badge variant="outline">Đảo (huỷ hoá đơn)</Badge>
					</div>
				)}
			</>
		),
	}),
	col.display({
		id: "item",
		header: "Hàng hoá / lô",
		cell: ({ row: { original: adj } }) => (
			<div className="space-y-1">
				<ItemCell item={adj.item} />
				<LotLink lot={adj.lot} />
			</div>
		),
	}),
	col.display({
		id: "invoice",
		header: "Hoá đơn",
		cell: ({ row: { original: adj } }) => (
			<div className="min-w-0">
				<div className="font-mono text-sm">{adj.invoice.invoice_number}</div>
				<div className="truncate text-xs text-muted-foreground">
					{adj.invoice.vendor.code} · HĐ {adj.invoice.number}
				</div>
			</div>
		),
	}),
	col.accessor("amount_vnd", {
		header: "Chênh lệch",
		meta: right,
		cell: ({ getValue }) => <SignedMoney value={getValue()} />,
	}),
	col.display({
		id: "unit_cost",
		header: "Giá vốn / ĐV chính",
		meta: right,
		cell: ({ row: { original: adj } }) => (
			<>
				<div>
					{formatUnitCost(adj.old_unit_cost_vnd)} →{" "}
					<span className="font-medium">
						{formatUnitCost(adj.new_unit_cost_vnd)}
					</span>
				</div>
				<div className="text-xs text-muted-foreground">
					/ {adj.item.base_uom_code}
				</div>
			</>
		),
	}),
	col.display({
		id: "split",
		header: "Còn tồn / đã xuất",
		meta: right,
		cell: ({ row: { original: adj } }) => (
			<>
				<div>
					{formatNumber(adj.remaining_qty_base)} ·{" "}
					<SignedMoney value={adj.remaining_value_vnd} />
				</div>
				{Number(adj.consumed_qty_base) !== 0 && (
					<div className="text-xs text-amber-700 dark:text-amber-400">
						Đã xuất {formatNumber(adj.consumed_qty_base)} ·{" "}
						{formatMoney(adj.consumed_value_vnd, "VND")}
					</div>
				)}
			</>
		),
	}),
]);

function CostAdjustmentsPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const canViewVendors = usePermission("VENDOR_VIEW");
	const list = useQuery(costAdjListQueryOptions(search));

	const { setSearch, setFilter } = listSearchSetters<Search>(navigate);
	const filtered =
		search.lot_id ||
		search.item_id ||
		search.invoice_id ||
		search.vendor_id ||
		search.date_from ||
		search.date_to;

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Điều chỉnh giá vốn"
				description="Chênh lệch giá vốn lô khi ghi sổ / huỷ hoá đơn NCC. Phần đã xuất khỏi lô chỉ ghi số liệu để kế toán xử lý."
			/>

			<div className="flex flex-wrap items-center gap-2">
				{canViewVendors && (
					<VendorFilter
						value={search.vendor_id}
						onChange={(vendor_id) => setFilter({ vendor_id })}
					/>
				)}
				<ItemFilter
					value={search.item_id}
					onChange={(item_id) => setFilter({ item_id })}
				/>
				<DateRangeFilter
					label="Ngày điều chỉnh"
					from={search.date_from}
					to={search.date_to}
					onChange={({ from, to }) =>
						setFilter({ date_from: from, date_to: to })
					}
				/>
				{(search.invoice_id || search.lot_id) && (
					<Link
						to="/cost-adjustments"
						search={{}}
						className={buttonVariants({ variant: "outline", size: "sm" })}
					>
						Bỏ lọc theo {search.invoice_id ? "hoá đơn" : "lô"}
					</Link>
				)}
			</div>

			<DataTable
				mobileCards
				columns={columns}
				data={list.data?.items}
				getRowId={(adj) => adj.id}
				isLoading={list.isPending}
				isFetching={list.isFetching}
				error={list.error}
				onRetry={() => list.refetch()}
				pagination={list.data?.pagination}
				onPageChange={(page) => setSearch({ page })}
				onPageSizeChange={(page_size) =>
					setSearch({ page_size, page: undefined })
				}
				rowLink={(adj) => ({
					to: "/cost-adjustments/$adjustmentId",
					params: { adjustmentId: adj.id },
				})}
				emptyMessage={
					filtered
						? "Không có điều chỉnh nào khớp bộ lọc"
						: "Chưa có điều chỉnh giá vốn nào"
				}
			/>
		</div>
	);
}
