import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import * as z from "zod";
import type { CustomerReturn } from "#/api/customer-return-api";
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
import { Can, usePermission } from "#/features/auth/permissions";
import { returnListQueryOptions } from "#/features/customer-returns/queries";
import { CustomerFilter } from "#/features/customers/components/customer-filter";
import {
	STOCK_DOC_STATUSES,
	stockDocStatusMap,
	stockDocStatusOptions,
} from "#/features/stock-docs/constants";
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
	qc: z.enum(["pending", "done"]).optional().catch(undefined),
	customer_id: idSearchSchema,
	sales_order_id: idSearchSchema,
	issue_id: idSearchSchema,
	lot_id: idSearchSchema,
	date_from: dateSchema,
	date_to: dateSchema,
});
type Search = z.infer<typeof searchSchema>;

const toQuery = ({ qc, ...search }: Search) => ({
	...search,
	qc_pending: qc === undefined ? undefined : qc === "pending",
});

export const Route = createFileRoute("/_adminLayout/customer-returns/")({
	validateSearch: searchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "CUSTOMER_RETURN_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchQuery(
			returnListQueryOptions(toQuery(deps)),
		);
	},
	component: CustomerReturnsPage,
});

const col = createDataTableColumns<CustomerReturn>();
const columns = col.columns([
	col.accessor("return_number", {
		header: "Số phiếu",
		enableSorting: true,
		meta: { className: "font-mono text-sm" },
	}),
	col.accessor("returned_at", {
		header: "Thời điểm trả",
		enableSorting: true,
		meta: { className: "whitespace-nowrap" },
		cell: ({ getValue }) => formatDateTime(getValue()),
	}),
	col.display({
		id: "customer",
		header: "Khách hàng",
		cell: ({ row: { original: r } }) => (
			<div className="min-w-0">
				<div className="max-w-64 truncate">{r.customer.name}</div>
				<div className="font-mono text-xs text-muted-foreground">
					{r.customer.code}
				</div>
			</div>
		),
	}),
	col.display({
		id: "source",
		header: "Phiếu xuất / đơn bán",
		meta: { className: "font-mono text-sm whitespace-nowrap" },
		cell: ({ row: { original: r } }) =>
			[r.issue.issue_number, r.sales_order?.so_number]
				.filter(Boolean)
				.join(" · "),
	}),
	col.accessor("reason", {
		header: "Lý do",
		meta: { className: "max-w-64 truncate" },
	}),
	col.accessor("status", {
		header: "Trạng thái",
		enableSorting: true,
		cell: ({ row: { original: r } }) => (
			<div className="space-y-1">
				<StatusBadge status={r.status} map={stockDocStatusMap} />
				{r.qc_pending_count > 0 && (
					<div className="text-xs text-amber-700 dark:text-amber-400">
						{r.qc_pending_count}/{r.line_count} dòng chờ QC
					</div>
				)}
			</div>
		),
	}),
	col.accessor("created_at", {
		header: "Ngày tạo",
		enableSorting: true,
		meta: { className: "whitespace-nowrap text-muted-foreground" },
		cell: ({ row: { original: r } }) =>
			`${formatDate(r.created_at)} · ${r.created_by.username ?? r.created_by.email}`,
	}),
]);

const qcOptions = [
	{ value: "pending" as const, label: "Còn hàng chờ QC" },
	{ value: "done" as const, label: "Không còn chờ QC" },
];

function CustomerReturnsPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const list = useQuery(returnListQueryOptions(toQuery(search)));
	const canFilterCustomer = usePermission("CUSTOMER_VIEW");

	const { setSearch, setFilter } = listSearchSetters<Search>(navigate);
	const filtered =
		search.q ||
		search.status ||
		search.qc ||
		search.customer_id ||
		search.sales_order_id ||
		search.issue_id ||
		search.lot_id ||
		search.date_from ||
		search.date_to;

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Khách trả hàng"
				description="Hàng trả nhập vào vị trí hàng trả và bị giữ tới khi QC nhận lại hoặc loại."
				actions={
					<Can perm="CUSTOMER_RETURN_CREATE">
						<Link to="/customer-returns/new" className={buttonVariants()}>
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
					placeholder="Tìm số phiếu, khách, phiếu xuất, đơn bán..."
				/>
				<FilterSelect
					value={search.status}
					onChange={(status) => setFilter({ status })}
					options={stockDocStatusOptions}
					allLabel="Tất cả trạng thái"
				/>
				<FilterSelect
					value={search.qc}
					onChange={(qc) => setFilter({ qc })}
					options={qcOptions}
					allLabel="Mọi tình trạng QC"
				/>
				{canFilterCustomer && (
					<CustomerFilter
						value={search.customer_id}
						onChange={(customer_id) => setFilter({ customer_id })}
					/>
				)}
				<DateRangeFilter
					label="Ngày trả"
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
				getRowId={(r) => r.id}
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
				rowLink={(r) => ({
					to: "/customer-returns/$returnId",
					params: { returnId: r.id },
				})}
				rowActions={(r) => [copyAction("số phiếu", r.return_number)]}
				emptyMessage={
					filtered
						? "Không có phiếu nào khớp bộ lọc"
						: "Chưa có phiếu khách trả hàng nào"
				}
			/>
		</div>
	);
}
