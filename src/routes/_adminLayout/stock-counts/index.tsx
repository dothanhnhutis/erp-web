import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import * as z from "zod";
import type { StockCount } from "#/api/stock-count-api";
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
import { countListQueryOptions } from "#/features/stock-counts/queries";
import { countScope } from "#/features/stock-counts/scope";
import {
	countStatusMap,
	countStatusOptions,
} from "#/features/stock-docs/constants";
import {
	LocationFilter,
	ZoneFilter,
} from "#/features/warehouse/components/warehouse-filters";
import { formatDate, formatDateTime } from "#/lib/format";
import {
	idSearchSchema,
	listSearchSchema,
	listSearchSetters,
} from "#/lib/list-search";

const dateSchema = z.iso.date().optional().catch(undefined);
const searchSchema = listSearchSchema.extend({
	status: z
		.enum(["DRAFT", "COUNTING", "POSTED", "CANCELLED"])
		.optional()
		.catch(undefined),
	location_id: idSearchSchema,
	zone_id: idSearchSchema,
	date_from: dateSchema,
	date_to: dateSchema,
});
type Search = z.infer<typeof searchSchema>;

export const Route = createFileRoute("/_adminLayout/stock-counts/")({
	validateSearch: searchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_COUNT_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchQuery(countListQueryOptions(deps));
	},
	component: StockCountsPage,
});

const col = createDataTableColumns<StockCount>();
const columns = col.columns([
	col.accessor("count_number", {
		header: "Số phiếu",
		enableSorting: true,
		meta: { className: "font-mono text-sm" },
	}),
	col.display({
		id: "scope",
		header: "Phạm vi",
		cell: ({ row: { original: o } }) => (
			<div className="min-w-0">
				<div className="font-mono text-xs">{countScope(o)}</div>
				<div className="truncate text-xs text-muted-foreground">
					{o.bin?.name ?? o.zone?.name ?? o.location.name}
				</div>
			</div>
		),
	}),
	col.display({
		id: "progress",
		header: "Đã đếm",
		meta: {
			className: "tabular-nums text-right whitespace-nowrap",
			headerClassName: "text-right",
		},
		cell: ({ row: { original: o } }) =>
			o.status === "DRAFT" ? "—" : `${o.counted_line_count}/${o.line_count}`,
	}),
	col.accessor("started_at", {
		header: "Bắt đầu đếm",
		enableSorting: true,
		meta: { className: "whitespace-nowrap" },
		cell: ({ getValue }) => formatDateTime(getValue()),
	}),
	col.accessor("status", {
		header: "Trạng thái",
		enableSorting: true,
		cell: ({ getValue }) => (
			<StatusBadge status={getValue()} map={countStatusMap} />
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

function StockCountsPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const list = useQuery(countListQueryOptions(search));

	const { setSearch, setFilter } = listSearchSetters<Search>(navigate);
	const filtered =
		search.q ||
		search.status ||
		search.location_id ||
		search.zone_id ||
		search.date_from ||
		search.date_to;

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Kiểm kê"
				description="Đếm thực tế theo kho / khu vực / vị trí, so với tồn sổ và ghi sổ chênh lệch."
				actions={
					<Can perm="STOCK_COUNT_CREATE">
						<Link to="/stock-counts/new" className={buttonVariants()}>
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
					placeholder="Tìm số phiếu, ghi chú..."
				/>
				<FilterSelect
					value={search.status}
					onChange={(status) => setFilter({ status })}
					options={countStatusOptions}
					allLabel="Tất cả trạng thái"
				/>
				<LocationFilter
					value={search.location_id}
					onChange={(location_id) =>
						setFilter({ location_id, zone_id: undefined })
					}
				/>
				<ZoneFilter
					value={search.zone_id}
					onChange={(zone_id) => setFilter({ zone_id })}
					locationId={search.location_id}
				/>
				<DateRangeFilter
					label="Ngày đếm"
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
					to: "/stock-counts/$countId",
					params: { countId: o.id },
				})}
				rowActions={(o) => [copyAction("số phiếu", o.count_number)]}
				emptyMessage={
					filtered
						? "Không có phiếu nào khớp bộ lọc"
						: "Chưa có phiếu kiểm kê nào"
				}
			/>
		</div>
	);
}
