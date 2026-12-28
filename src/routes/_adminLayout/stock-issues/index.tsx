import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import * as z from "zod";
import type { StockIssue } from "#/api/stock-issue-api";
import {
	copyAction,
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { DateRangeFilter } from "#/components/common/date-range-filter";
import { FilterSelect } from "#/components/common/filter-select";
import { NameCell } from "#/components/common/name-cell";
import { PageHeader } from "#/components/common/page-header";
import { SearchInput } from "#/components/common/search-input";
import { StatusBadge } from "#/components/common/status-badge";
import { buttonVariants } from "#/components/ui/button";
import { requirePermission } from "#/features/auth/guards";
import { Can } from "#/features/auth/permissions";
import { CustomerFilter } from "#/features/customers/components/customer-filter";
import { ItemFilter } from "#/features/items/components/item-filter";
import {
	issueTypeLabels,
	issueTypeOptions,
	STOCK_DOC_STATUSES,
	stockDocStatusMap,
	stockDocStatusOptions,
} from "#/features/stock-docs/constants";
import {
	DELIVERY_STATUSES,
	deliveryStatusMap,
	deliveryStatusOptions,
} from "#/features/stock-issues/delivery";
import { issueListQueryOptions } from "#/features/stock-issues/queries";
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
	issue_type: z
		.enum(["PRODUCTION", "QC_SAMPLE", "SALE", "RETURN_VENDOR", "SCRAP"])
		.optional()
		.catch(undefined),
	item_id: idSearchSchema,
	lot_id: idSearchSchema,
	vendor_id: idSearchSchema,
	production_order_id: idSearchSchema,
	customer_id: idSearchSchema,
	sales_order_id: idSearchSchema,
	location_id: idSearchSchema,
	delivery_status: enumSearch(DELIVERY_STATUSES),
	date_from: dateSchema,
	date_to: dateSchema,
});
type Search = z.infer<typeof searchSchema>;

export const Route = createFileRoute("/_adminLayout/stock-issues/")({
	validateSearch: searchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_ISSUE_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchQuery(issueListQueryOptions(deps));
	},
	component: StockIssuesPage,
});

const recipient = (o: StockIssue) =>
	o.production_order
		? `${o.production_order.order_number} · mẻ ${o.production_order.batch_no}`
		: [
				o.vendor?.name,
				o.customer?.name,
				o.sales_order?.so_number,
				o.customer ? undefined : o.counterparty,
			]
				.filter(Boolean)
				.join(" · ") || "—";

const col = createDataTableColumns<StockIssue>();
const columns = col.columns([
	col.accessor("issue_number", {
		header: "Số phiếu",
		enableSorting: true,
		meta: { className: "font-mono text-sm" },
	}),
	col.accessor("issued_at", {
		header: "Thời điểm xuất",
		enableSorting: true,
		meta: { className: "whitespace-nowrap" },
		cell: ({ getValue }) => formatDateTime(getValue()),
	}),
	col.accessor("issue_type", {
		header: "Loại",
		meta: { className: "whitespace-nowrap" },
		cell: ({ getValue }) => issueTypeLabels[getValue()],
	}),
	col.display({
		id: "recipient",
		header: "Bên nhận / lệnh",
		cell: ({ row: { original: o } }) => <NameCell name={recipient(o)} />,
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
		cell: ({ row: { original: o } }) => (
			<div className="flex flex-col items-start gap-1">
				<StatusBadge status={o.status} map={stockDocStatusMap} />
				{o.delivery && o.status === "POSTED" && (
					<StatusBadge status={o.delivery.status} map={deliveryStatusMap} />
				)}
			</div>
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

function StockIssuesPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const list = useQuery(issueListQueryOptions(search));

	const { setSearch, setFilter } = listSearchSetters<Search>(navigate);
	const filtered =
		search.q ||
		search.status ||
		search.issue_type ||
		search.item_id ||
		search.lot_id ||
		search.vendor_id ||
		search.production_order_id ||
		search.customer_id ||
		search.sales_order_id ||
		search.location_id ||
		search.delivery_status ||
		search.date_from ||
		search.date_to;

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Xuất kho"
				description="Xuất nguyên vật liệu cho sản xuất, xuất bán, lấy mẫu QC, trả NCC, huỷ hàng. Lô chọn theo FEFO nếu không chỉ định."
				actions={
					<Can perm="STOCK_ISSUE_CREATE">
						<Link to="/stock-issues/new" className={buttonVariants()}>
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
					placeholder="Tìm số phiếu, lệnh SX, khách, bên nhận..."
				/>
				<FilterSelect
					value={search.issue_type}
					onChange={(issue_type) => setFilter({ issue_type })}
					options={issueTypeOptions}
					allLabel="Mọi loại xuất"
				/>
				<FilterSelect
					value={search.status}
					onChange={(status) => setFilter({ status })}
					options={stockDocStatusOptions}
					allLabel="Tất cả trạng thái"
				/>
				<FilterSelect
					value={search.delivery_status}
					onChange={(delivery_status) => setFilter({ delivery_status })}
					options={deliveryStatusOptions}
					allLabel="Mọi trạng thái giao"
				/>
				<ItemFilter
					value={search.item_id}
					onChange={(item_id) => setFilter({ item_id })}
				/>
				<CustomerFilter
					value={search.customer_id}
					onChange={(customer_id) => setFilter({ customer_id })}
				/>
				<LocationFilter
					value={search.location_id}
					onChange={(location_id) => setFilter({ location_id })}
				/>
				<DateRangeFilter
					label="Ngày xuất"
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
					to: "/stock-issues/$issueId",
					params: { issueId: o.id },
				})}
				rowActions={(o) => [copyAction("số phiếu", o.issue_number)]}
				emptyMessage={
					filtered
						? "Không có phiếu nào khớp bộ lọc"
						: "Chưa có phiếu xuất kho nào"
				}
			/>
		</div>
	);
}
