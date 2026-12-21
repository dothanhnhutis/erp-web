import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import * as z from "zod";
import type { CustomerReceipt } from "#/api/customer-receipt-api";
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
import {
	RECEIPT_STATUSES,
	receiptStatusMap,
	receiptStatusOptions,
} from "#/features/customer-receipts/constants";
import { crListQueryOptions } from "#/features/customer-receipts/queries";
import { CustomerFilter } from "#/features/customers/components/customer-filter";
import {
	PAYMENT_METHODS,
	paymentMethodLabels,
	paymentMethodOptions,
} from "#/features/vendor-payments/constants";
import { dec } from "#/lib/decimal";
import { formatDate, formatMoney } from "#/lib/format";
import {
	boolFilterSchema,
	enumSearch,
	idSearchSchema,
	listSearchSchema,
	listSearchSetters,
	toBoolFilter,
} from "#/lib/list-search";

const dateSchema = z.iso.date().optional().catch(undefined);
const searchSchema = listSearchSchema.extend({
	status: enumSearch(RECEIPT_STATUSES),
	customer_id: idSearchSchema,
	method: enumSearch(PAYMENT_METHODS),
	has_unallocated: boolFilterSchema,
	date_from: dateSchema,
	date_to: dateSchema,
});
type Search = z.infer<typeof searchSchema>;

const toQuery = ({ has_unallocated, ...rest }: Search) => ({
	...rest,
	has_unallocated: toBoolFilter(has_unallocated),
});

export const Route = createFileRoute("/_adminLayout/customer-receipts/")({
	validateSearch: searchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "CUSTOMER_RECEIPT_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchQuery(crListQueryOptions(toQuery(deps)));
	},
	component: CustomerReceiptsPage,
});

const money = {
	className: "text-right whitespace-nowrap",
	headerClassName: "text-right",
};
const col = createDataTableColumns<CustomerReceipt>();
const columns = col.columns([
	col.accessor("receipt_number", {
		header: "Số phiếu",
		enableSorting: true,
		meta: { className: "font-mono text-sm" },
	}),
	col.accessor("receipt_date", {
		header: "Ngày thu",
		enableSorting: true,
		meta: { className: "whitespace-nowrap" },
		cell: ({ getValue }) => formatDate(getValue()),
	}),
	col.accessor((r) => r.customer.code, {
		id: "customer_code",
		header: "Khách hàng",
		enableSorting: true,
		cell: ({ row: { original: r } }) => (
			<div className="max-w-64 min-w-0">
				<div className="truncate">{r.customer.name}</div>
				<div className="font-mono text-xs text-muted-foreground">
					{r.customer.code}
				</div>
			</div>
		),
	}),
	col.accessor("method", {
		header: "Hình thức",
		cell: ({ row: { original: r } }) => (
			<div>
				{paymentMethodLabels[r.method]}
				{r.reference_no && (
					<div className="font-mono text-xs text-muted-foreground">
						{r.reference_no}
					</div>
				)}
			</div>
		),
	}),
	col.accessor("amount", {
		header: "Số tiền",
		enableSorting: true,
		meta: money,
		cell: ({ row: { original: r } }) => (
			<div>
				{formatMoney(r.amount, r.currency)}
				{r.currency !== "VND" && (
					<div className="text-xs text-muted-foreground">
						{formatMoney(r.amount_vnd, "VND")}
					</div>
				)}
			</div>
		),
	}),
	col.accessor("unallocated_amount", {
		header: "Trả trước",
		meta: money,
		cell: ({ row: { original: r } }) =>
			r.status === "CANCELLED" || dec.isZero(r.unallocated_amount) ? (
				<span className="text-muted-foreground">—</span>
			) : (
				formatMoney(r.unallocated_amount, r.currency)
			),
	}),
	col.accessor("status", {
		header: "Trạng thái",
		enableSorting: true,
		cell: ({ getValue }) => (
			<StatusBadge status={getValue()} map={receiptStatusMap} />
		),
	}),
]);

const advanceOptions = [
	{ value: "true" as const, label: "Còn tiền trả trước" },
	{ value: "false" as const, label: "Đã phân bổ hết" },
];

function CustomerReceiptsPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const canViewCustomers = usePermission("CUSTOMER_VIEW");
	const list = useQuery(crListQueryOptions(toQuery(search)));
	const { setSearch, setFilter } = listSearchSetters<Search>(navigate);
	const filtered =
		search.q ||
		search.status ||
		search.customer_id ||
		search.method ||
		search.has_unallocated ||
		search.date_from ||
		search.date_to;

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Phiếu thu"
				description="Thu tiền khách hàng cho hoá đơn đã ghi sổ hoặc khách trả trước; công nợ giảm khi phiếu được duyệt."
				actions={
					<Can perm="CUSTOMER_RECEIPT_CREATE">
						<Link to="/customer-receipts/new" className={buttonVariants()}>
							<PlusIcon />
							Tạo phiếu thu
						</Link>
					</Can>
				}
			/>

			<div className="flex flex-wrap items-center gap-2">
				<SearchInput
					className="w-full sm:w-72"
					value={search.q}
					onChange={(q) => setFilter({ q })}
					placeholder="Tìm số phiếu, số tham chiếu, khách hàng..."
				/>
				<FilterSelect
					value={search.status}
					onChange={(status) => setFilter({ status })}
					options={receiptStatusOptions}
					allLabel="Tất cả trạng thái"
				/>
				<FilterSelect
					value={search.method}
					onChange={(method) => setFilter({ method })}
					options={paymentMethodOptions}
					allLabel="Mọi hình thức"
				/>
				<FilterSelect
					value={search.has_unallocated}
					onChange={(has_unallocated) => setFilter({ has_unallocated })}
					options={advanceOptions}
					allLabel="Mọi tình trạng phân bổ"
					className="w-52"
				/>
				{canViewCustomers && (
					<CustomerFilter
						value={search.customer_id}
						onChange={(customer_id) => setFilter({ customer_id })}
					/>
				)}
				<DateRangeFilter
					label="Ngày thu"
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
					to: "/customer-receipts/$receiptId",
					params: { receiptId: r.id },
				})}
				rowActions={(r) => [copyAction("số phiếu", r.receipt_number)]}
				emptyMessage={
					filtered
						? "Không có phiếu thu nào khớp bộ lọc"
						: "Chưa có phiếu thu nào"
				}
			/>
		</div>
	);
}
