import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import * as z from "zod";
import type { VendorPayment } from "#/api/vendor-payment-api";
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
	PAYMENT_METHODS,
	PAYMENT_STATUSES,
	paymentMethodLabels,
	paymentMethodOptions,
	paymentStatusMap,
	paymentStatusOptions,
} from "#/features/vendor-payments/constants";
import { vpListQueryOptions } from "#/features/vendor-payments/queries";
import { VendorFilter } from "#/features/vendors/components/vendor-filter";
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
	status: enumSearch(PAYMENT_STATUSES),
	vendor_id: idSearchSchema,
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

export const Route = createFileRoute("/_adminLayout/vendor-payments/")({
	validateSearch: searchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "VENDOR_PAYMENT_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchQuery(vpListQueryOptions(toQuery(deps)));
	},
	component: VendorPaymentsPage,
});

const money = {
	className: "text-right whitespace-nowrap",
	headerClassName: "text-right",
};
const col = createDataTableColumns<VendorPayment>();
const columns = col.columns([
	col.accessor("payment_number", {
		header: "Số phiếu",
		enableSorting: true,
		meta: { className: "font-mono text-sm" },
	}),
	col.accessor("payment_date", {
		header: "Ngày chi",
		enableSorting: true,
		meta: { className: "whitespace-nowrap" },
		cell: ({ getValue }) => formatDate(getValue()),
	}),
	col.accessor((p) => p.vendor.code, {
		id: "vendor_code",
		header: "Nhà cung cấp",
		enableSorting: true,
		cell: ({ row: { original: p } }) => (
			<div className="max-w-64 min-w-0">
				<div className="truncate">{p.vendor.name}</div>
				<div className="font-mono text-xs text-muted-foreground">
					{p.vendor.code}
				</div>
			</div>
		),
	}),
	col.accessor("method", {
		header: "Hình thức",
		cell: ({ row: { original: p } }) => (
			<div>
				{paymentMethodLabels[p.method]}
				{p.reference_no && (
					<div className="font-mono text-xs text-muted-foreground">
						{p.reference_no}
					</div>
				)}
			</div>
		),
	}),
	col.accessor("amount", {
		header: "Số tiền",
		enableSorting: true,
		meta: money,
		cell: ({ row: { original: p } }) => (
			<div>
				{formatMoney(p.amount, p.currency)}
				{p.currency !== "VND" && (
					<div className="text-xs text-muted-foreground">
						{formatMoney(p.amount_vnd, "VND")}
					</div>
				)}
			</div>
		),
	}),
	col.accessor("unallocated_amount", {
		header: "Trả trước",
		meta: money,
		cell: ({ row: { original: p } }) =>
			p.status === "CANCELLED" || dec.isZero(p.unallocated_amount) ? (
				<span className="text-muted-foreground">—</span>
			) : (
				formatMoney(p.unallocated_amount, p.currency)
			),
	}),
	col.accessor("status", {
		header: "Trạng thái",
		enableSorting: true,
		cell: ({ getValue }) => (
			<StatusBadge status={getValue()} map={paymentStatusMap} />
		),
	}),
]);

const advanceOptions = [
	{ value: "true" as const, label: "Còn tiền trả trước" },
	{ value: "false" as const, label: "Đã phân bổ hết" },
];

function VendorPaymentsPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const canViewVendors = usePermission("VENDOR_VIEW");
	const list = useQuery(vpListQueryOptions(toQuery(search)));
	const { setSearch, setFilter } = listSearchSetters<Search>(navigate);
	const filtered =
		search.q ||
		search.status ||
		search.vendor_id ||
		search.method ||
		search.has_unallocated ||
		search.date_from ||
		search.date_to;

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Phiếu chi nhà cung cấp"
				description="Trả tiền cho hoá đơn đã ghi sổ hoặc trả trước; công nợ giảm khi phiếu được duyệt."
				actions={
					<Can perm="VENDOR_PAYMENT_CREATE">
						<Link to="/vendor-payments/new" className={buttonVariants()}>
							<PlusIcon />
							Tạo phiếu chi
						</Link>
					</Can>
				}
			/>

			<div className="flex flex-wrap items-center gap-2">
				<SearchInput
					className="w-full sm:w-72"
					value={search.q}
					onChange={(q) => setFilter({ q })}
					placeholder="Tìm số phiếu, số tham chiếu, NCC..."
				/>
				<FilterSelect
					value={search.status}
					onChange={(status) => setFilter({ status })}
					options={paymentStatusOptions}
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
				{canViewVendors && (
					<VendorFilter
						value={search.vendor_id}
						onChange={(vendor_id) => setFilter({ vendor_id })}
					/>
				)}
				<DateRangeFilter
					label="Ngày chi"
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
				getRowId={(p) => p.id}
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
				rowLink={(p) => ({
					to: "/vendor-payments/$paymentId",
					params: { paymentId: p.id },
				})}
				rowActions={(p) => [copyAction("số phiếu", p.payment_number)]}
				emptyMessage={
					filtered
						? "Không có phiếu chi nào khớp bộ lọc"
						: "Chưa có phiếu chi nào"
				}
			/>
		</div>
	);
}
