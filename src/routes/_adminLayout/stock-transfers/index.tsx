import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import * as z from "zod";
import type { StockTransfer } from "#/api/stock-transfer-api";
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
import {
	STOCK_DOC_STATUSES,
	stockDocStatusMap,
	stockDocStatusOptions,
} from "#/features/stock-docs/constants";
import { transferListQueryOptions } from "#/features/stock-transfers/queries";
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
	item_id: idSearchSchema,
	lot_id: idSearchSchema,
	location_id: idSearchSchema,
	date_from: dateSchema,
	date_to: dateSchema,
});
type Search = z.infer<typeof searchSchema>;

export const Route = createFileRoute("/_adminLayout/stock-transfers/")({
	validateSearch: searchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_TRANSFER_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchQuery(transferListQueryOptions(deps));
	},
	component: StockTransfersPage,
});

const col = createDataTableColumns<StockTransfer>();
const columns = col.columns([
	col.accessor("transfer_number", {
		header: "Số phiếu",
		enableSorting: true,
		meta: { className: "font-mono text-sm" },
	}),
	col.accessor("transferred_at", {
		header: "Thời điểm chuyển",
		enableSorting: true,
		meta: { className: "whitespace-nowrap" },
		cell: ({ getValue }) => formatDateTime(getValue()),
	}),
	col.accessor("reason", {
		header: "Lý do",
		meta: { className: "max-w-64 truncate" },
		cell: ({ getValue }) => getValue() ?? "—",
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

function StockTransfersPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const list = useQuery(transferListQueryOptions(search));

	const { setSearch, setFilter } = listSearchSetters<Search>(navigate);
	const filtered =
		search.q ||
		search.status ||
		search.item_id ||
		search.lot_id ||
		search.location_id ||
		search.date_from ||
		search.date_to;

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Chuyển kho"
				description="Chuyển hàng giữa các vị trí / kho: cất hàng đã duyệt QC, dồn vị trí, đưa hàng không đạt ra khu trả / huỷ."
				actions={
					<Can perm="STOCK_TRANSFER_CREATE">
						<Link to="/stock-transfers/new" className={buttonVariants()}>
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
					placeholder="Tìm số phiếu, lý do, ghi chú..."
				/>
				<FilterSelect
					value={search.status}
					onChange={(status) => setFilter({ status })}
					options={stockDocStatusOptions}
					allLabel="Tất cả trạng thái"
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
					label="Ngày chuyển"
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
					to: "/stock-transfers/$transferId",
					params: { transferId: o.id },
				})}
				rowActions={(o) => [copyAction("số phiếu", o.transfer_number)]}
				emptyMessage={
					filtered
						? "Không có phiếu nào khớp bộ lọc"
						: "Chưa có phiếu chuyển kho nào"
				}
			/>
		</div>
	);
}
