import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import * as z from "zod";
import globalServices from "#/api/global";
import type { SalesOrder } from "#/api/sales-order-api";
import {
	copyAction,
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { DateRangeFilter } from "#/components/common/date-range-filter";
import { ExportButton } from "#/components/common/export-button";
import { FilterSelect } from "#/components/common/filter-select";
import { PageHeader } from "#/components/common/page-header";
import { SearchInput } from "#/components/common/search-input";
import { StatusBadge } from "#/components/common/status-badge";
import { buttonVariants } from "#/components/ui/button";
import { requirePermission } from "#/features/auth/guards";
import { Can, usePermission } from "#/features/auth/permissions";
import { CustomerFilter } from "#/features/customers/components/customer-filter";
import { ItemFilter } from "#/features/items/components/item-filter";
import {
	SO_STATUSES,
	soStatusMap,
	soStatusOptions,
} from "#/features/sales-orders/constants";
import { soListQueryOptions } from "#/features/sales-orders/queries";
import { formatDate, formatMoney } from "#/lib/format";
import {
	enumSearch,
	idSearchSchema,
	listSearchSchema,
	listSearchSetters,
} from "#/lib/list-search";

const dateSchema = z.iso.date().optional().catch(undefined);

const searchSchema = listSearchSchema.extend({
	status: enumSearch(SO_STATUSES),
	customer_id: idSearchSchema,
	item_id: idSearchSchema,
	date_from: dateSchema,
	date_to: dateSchema,
});
type Search = z.infer<typeof searchSchema>;

export const Route = createFileRoute("/_adminLayout/sales-orders/")({
	validateSearch: searchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "SALES_ORDER_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchQuery(soListQueryOptions(deps));
	},
	component: SalesOrdersPage,
});

const col = createDataTableColumns<SalesOrder>();
const columns = col.columns([
	col.accessor("so_number", {
		enableSorting: true,
		meta: { className: "font-mono text-sm" },
		header: "Số đơn",
		cell: ({ row: { original: so } }) => so.so_number,
	}),
	col.accessor((so) => so.customer.code, {
		id: "customer_code",
		enableSorting: true,
		header: "Khách hàng",
		cell: ({ row: { original: so } }) => (
			<div className="min-w-0">
				<div className="max-w-64 truncate">{so.customer.name}</div>
				<div className="text-xs text-muted-foreground">
					<span className="font-mono">{so.customer.code}</span>
					{so.customer_po_no && ` · Đơn khách ${so.customer_po_no}`}
				</div>
			</div>
		),
	}),
	col.accessor("order_date", {
		enableSorting: true,
		meta: { className: "whitespace-nowrap" },
		header: "Ngày đặt",
		cell: ({ row: { original: so } }) => formatDate(so.order_date),
	}),
	col.accessor("expected_delivery_date", {
		enableSorting: true,
		meta: { className: "whitespace-nowrap text-muted-foreground" },
		header: "Giao dự kiến",
		cell: ({ row: { original: so } }) => formatDate(so.expected_delivery_date),
	}),
	col.accessor("total_amount_vnd", {
		enableSorting: true,
		meta: {
			className: "text-right whitespace-nowrap",
			headerClassName: "text-right",
		},
		header: "Tổng tiền",
		cell: ({ row: { original: so } }) => (
			<div>
				<div className="font-medium">
					{formatMoney(so.total_amount, so.currency)}
				</div>
				{so.currency !== "VND" && (
					<div className="text-xs text-muted-foreground">
						{formatMoney(so.total_amount_vnd, "VND")}
					</div>
				)}
			</div>
		),
	}),
	col.accessor("status", {
		enableSorting: true,
		header: "Trạng thái",
		cell: ({ row: { original: so } }) => (
			<StatusBadge status={so.status} map={soStatusMap} />
		),
	}),
]);

function SalesOrdersPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const list = useQuery(soListQueryOptions(search));
	const canFilterCustomer = usePermission("CUSTOMER_VIEW");

	const { setSearch, setFilter } = listSearchSetters<Search>(navigate);

	const filtered =
		search.q ||
		search.status ||
		search.customer_id ||
		search.item_id ||
		search.date_from ||
		search.date_to;

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Đơn bán hàng"
				description="Đơn của khách: nháp → xác nhận → giao hàng qua phiếu xuất kho."
				actions={
					<>
						<ExportButton
							fetchFile={() => globalServices.salesOrder.exportList(search)}
						/>
						<Can perm="SALES_ORDER_CREATE">
							<Link to="/sales-orders/new" className={buttonVariants()}>
								<PlusIcon />
								Tạo đơn
							</Link>
						</Can>
					</>
				}
			/>

			<div className="flex flex-wrap items-center gap-2">
				<SearchInput
					className="w-full sm:w-64"
					value={search.q}
					onChange={(q) => setFilter({ q })}
					placeholder="Tìm số đơn, đơn của khách, khách hàng..."
				/>
				<FilterSelect
					value={search.status}
					onChange={(status) => setFilter({ status })}
					options={soStatusOptions}
					allLabel="Tất cả trạng thái"
				/>
				{canFilterCustomer && (
					<CustomerFilter
						value={search.customer_id}
						onChange={(customer_id) => setFilter({ customer_id })}
					/>
				)}
				<ItemFilter
					value={search.item_id}
					onChange={(item_id) => setFilter({ item_id })}
				/>
				<DateRangeFilter
					label="Ngày đặt"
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
				getRowId={(so) => so.id}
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
				rowLink={(so) => ({
					to: "/sales-orders/$soId",
					params: { soId: so.id },
				})}
				rowActions={(so) => [copyAction("số đơn", so.so_number)]}
				emptyMessage={
					filtered ? "Không có đơn nào khớp bộ lọc" : "Chưa có đơn bán nào"
				}
			/>
		</div>
	);
}
