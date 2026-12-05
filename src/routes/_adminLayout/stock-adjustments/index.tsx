import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import * as z from "zod";
import type { StockAdjustment } from "#/api/stock-adjustment-api";
import {
	copyAction,
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { DateRangeFilter } from "#/components/common/date-range-filter";
import { FilterSelect } from "#/components/common/filter-select";
import { PageHeader } from "#/components/common/page-header";
import { SearchInput } from "#/components/common/search-input";
import { StatusBadge } from "#/components/common/status-badge";
import { buttonVariants } from "#/components/ui/button";
import { requirePermission } from "#/features/auth/guards";
import { Can } from "#/features/auth/permissions";
import { ItemFilter } from "#/features/items/components/item-filter";
import { adjustmentListQueryOptions } from "#/features/stock-adjustments/queries";
import {
	adjustmentReasonLabels,
	adjustmentReasonOptions,
	STOCK_DOC_STATUSES,
	stockDocStatusMap,
	stockDocStatusOptions,
} from "#/features/stock-docs/constants";
import { LocationFilter } from "#/features/warehouse/components/warehouse-filters";
import { formatDate, formatDateTime } from "#/lib/format";
import {
	enumSearch,
	idSearchSchema,
	listSearchSchema,
	listSearchSetters,
} from "#/lib/list-search";

const dateSchema = z.iso.date().optional().catch(undefined);
const searchSchema = listSearchSchema.extend({
	status: enumSearch(STOCK_DOC_STATUSES),
	reason_code: z
		.enum(["DAMAGE", "LOSS", "FOUND", "EXPIRED", "OTHER"])
		.optional()
		.catch(undefined),
	item_id: idSearchSchema,
	lot_id: idSearchSchema,
	location_id: idSearchSchema,
	date_from: dateSchema,
	date_to: dateSchema,
});
type Search = z.infer<typeof searchSchema>;

export const Route = createFileRoute("/_adminLayout/stock-adjustments/")({
	validateSearch: searchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_ADJUSTMENT_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchQuery(adjustmentListQueryOptions(deps));
	},
	component: StockAdjustmentsPage,
});

const col = createDataTableColumns<StockAdjustment>();
const columns = col.columns([
	col.accessor("adjustment_number", {
		header: "Số phiếu",
		enableSorting: true,
		meta: { className: "font-mono text-sm" },
	}),
	col.accessor("adjusted_at", {
		header: "Thời điểm",
		enableSorting: true,
		meta: { className: "whitespace-nowrap" },
		cell: ({ getValue }) => formatDateTime(getValue()),
	}),
	col.accessor("reason_code", {
		header: "Lý do",
		cell: ({ row: { original: o } }) => (
			<div className="min-w-0 max-w-64">
				<div>{adjustmentReasonLabels[o.reason_code]}</div>
				{o.reason && (
					<div className="truncate text-xs text-muted-foreground">
						{o.reason}
					</div>
				)}
			</div>
		),
	}),
	col.accessor("line_count", {
		header: "Số dòng",
		meta: {
			className: "tabular-nums text-right",
			headerClassName: "text-right",
		},
	}),
	col.accessor("status", {
		header: "Trạng thái",
		enableSorting: true,
		cell: ({ getValue }) => (
			<StatusBadge status={getValue()} map={stockDocStatusMap} />
		),
	}),
	col.accessor("created_at", {
		header: "Ngày tạo",
		enableSorting: true,
		meta: { className: "whitespace-nowrap text-muted-foreground" },
		cell: ({ row: { original: o } }) =>
			`${formatDate(o.created_at)} · ${o.created_by.username ?? o.created_by.email}`,
	}),
]);

function StockAdjustmentsPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const list = useQuery(adjustmentListQueryOptions(search));

	const { setSearch, setFilter } = listSearchSetters<Search>(navigate);
	const filtered =
		search.q ||
		search.status ||
		search.reason_code ||
		search.item_id ||
		search.lot_id ||
		search.location_id ||
		search.date_from ||
		search.date_to;

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Điều chỉnh tồn"
				description="Tăng / giảm tồn ngoài chứng từ: hàng hỏng, mất, hết hạn, tìm thấy hàng thừa."
				actions={
					<Can perm="STOCK_ADJUSTMENT_CREATE">
						<Link to="/stock-adjustments/new" className={buttonVariants()}>
							<PlusIcon />
							Tạo phiếu
						</Link>
					</Can>
				}
			/>

			<div className="flex flex-wrap items-center gap-2">
				<SearchInput
					className="w-full sm:w-64"
					value={search.q}
					onChange={(q) => setFilter({ q })}
					placeholder="Tìm số phiếu, diễn giải, ghi chú..."
				/>
				<FilterSelect
					value={search.status}
					onChange={(status) => setFilter({ status })}
					options={stockDocStatusOptions}
					allLabel="Tất cả trạng thái"
				/>
				<FilterSelect
					value={search.reason_code}
					onChange={(reason_code) => setFilter({ reason_code })}
					options={adjustmentReasonOptions}
					allLabel="Mọi lý do"
				/>
				<ItemFilter
					value={search.item_id}
					onChange={(item_id) => setFilter({ item_id })}
				/>
				<LocationFilter
					value={search.location_id}
					onChange={(location_id) => setFilter({ location_id })}
				/>
				<DateRangeFilter
					label="Ngày điều chỉnh"
					from={search.date_from}
					to={search.date_to}
					onChange={({ from, to }) =>
						setFilter({ date_from: from, date_to: to })
					}
				/>
			</div>

			<DataTable
				mobileCards
				columns={columns}
				data={list.data?.items}
				getRowId={(o) => o.id}
				isLoading={list.isPending}
				isFetching={list.isFetching}
				error={list.error}
				onRetry={() => list.refetch()}
				pagination={list.data?.pagination}
				sort={search.sort}
				onSortChange={(sort) => setSearch({ sort })}
				onPageChange={(page) => setSearch({ page })}
				onPageSizeChange={(page_size) =>
					setSearch({ page_size, page: undefined })
				}
				rowLink={(o) => ({
					to: "/stock-adjustments/$adjustmentId",
					params: { adjustmentId: o.id },
				})}
				rowActions={(o) => [copyAction("số phiếu", o.adjustment_number)]}
				emptyMessage={
					filtered
						? "Không có phiếu nào khớp bộ lọc"
						: "Chưa có phiếu điều chỉnh tồn nào"
				}
			/>
		</div>
	);
}
