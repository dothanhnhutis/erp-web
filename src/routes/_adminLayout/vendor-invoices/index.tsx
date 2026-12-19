import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import * as z from "zod";
import type { VendorInvoice } from "#/api/vendor-invoice-api";
import {
	copyAction,
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { DateRangeFilter } from "#/components/common/date-range-filter";
import { FilterSelect } from "#/components/common/filter-select";
import { PageHeader } from "#/components/common/page-header";
import { SCROLL_TABS_LIST } from "#/components/common/scroll-tabs";
import { SearchInput } from "#/components/common/search-input";
import { StatusBadge } from "#/components/common/status-badge";
import { buttonVariants } from "#/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { requirePermission } from "#/features/auth/guards";
import { Can, usePermission } from "#/features/auth/permissions";
import { ItemFilter } from "#/features/items/components/item-filter";
import { UninvoicedTab } from "#/features/vendor-invoices/components/uninvoiced-tab";
import {
	invoiceStatusMap,
	invoiceStatusOptions,
	matchStatusMap,
	matchStatusOptions,
} from "#/features/vendor-invoices/constants";
import {
	uninvoicedQueryOptions,
	viListQueryOptions,
} from "#/features/vendor-invoices/queries";
import {
	INVOICE_PAYMENT_STATUSES,
	invoicePaymentStatusMap,
	invoicePaymentStatusOptions,
} from "#/features/vendor-payments/constants";
import { VendorFilter } from "#/features/vendors/components/vendor-filter";
import { formatDate, formatMoney, formatNumber, todayVN } from "#/lib/format";
import {
	boolFilterSchema,
	enumSearch,
	idSearchSchema,
	listSearchSchema,
	listSearchSetters,
	toBoolFilter,
} from "#/lib/list-search";
import { cn } from "#/lib/utils";

const dateSchema = z.iso.date().optional().catch(undefined);
const searchSchema = listSearchSchema.extend({
	status: z
		.enum(["DRAFT", "PENDING_APPROVAL", "POSTED", "CANCELLED"])
		.optional()
		.catch(undefined),
	match_status: z.enum(["MATCHED", "VARIANCE"]).optional().catch(undefined),
	vendor_id: idSearchSchema,
	gr_id: idSearchSchema,
	item_id: idSearchSchema,
	date_from: dateSchema,
	date_to: dateSchema,
	payment_status: enumSearch(INVOICE_PAYMENT_STATUSES),
	overdue: boolFilterSchema,
	view: z.enum(["uninvoiced"]).optional().catch(undefined),
});
type Search = z.infer<typeof searchSchema>;

const toQuery = ({ overdue, view: _, ...rest }: Search) => ({
	...rest,
	overdue: toBoolFilter(overdue),
});

const uninvoicedQuery = (s: Search) => ({
	q: s.q,
	vendor_id: s.vendor_id,
	page: s.page,
	page_size: s.page_size,
});

export const Route = createFileRoute("/_adminLayout/vendor-invoices/")({
	validateSearch: searchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "VENDOR_INVOICE_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		if (deps.view === "uninvoiced")
			void context.queryClient.prefetchQuery(
				uninvoicedQueryOptions(uninvoicedQuery(deps)),
			);
		else
			void context.queryClient.prefetchQuery(viListQueryOptions(toQuery(deps)));
	},
	component: VendorInvoicesPage,
});

const col = createDataTableColumns<VendorInvoice>();
const columns = col.columns([
	col.accessor("invoice_number", {
		header: "Số nội bộ",
		enableSorting: true,
		meta: { className: "font-mono text-sm" },
	}),
	col.accessor((vi) => vi.vendor.code, {
		id: "vendor_code",
		header: "Nhà cung cấp",
		enableSorting: true,
		cell: ({ row: { original: vi } }) => (
			<div className="min-w-0 max-w-64">
				<div className="truncate">{vi.vendor.name}</div>
				<div className="font-mono text-xs text-muted-foreground">
					{vi.vendor.code}
				</div>
			</div>
		),
	}),
	col.display({
		id: "number",
		header: "Ký hiệu / số HĐ",
		meta: { className: "font-mono text-xs whitespace-nowrap" },
		cell: ({ row: { original: vi } }) =>
			vi.series ? `${vi.series} · ${vi.number}` : vi.number,
	}),
	col.accessor("invoice_date", {
		header: "Ngày HĐ",
		enableSorting: true,
		meta: { className: "whitespace-nowrap" },
		cell: ({ getValue }) => formatDate(getValue()),
	}),
	col.accessor("due_date", {
		header: "Hạn TT",
		enableSorting: true,
		meta: { className: "whitespace-nowrap" },
		cell: ({ row: { original: vi } }) => {
			if (!vi.due_date) return <span className="text-muted-foreground">—</span>;
			const overdue =
				vi.status !== "CANCELLED" &&
				vi.payment_status !== "PAID" &&
				vi.due_date < todayVN();
			return (
				<span className={cn(overdue && "text-destructive")}>
					{formatDate(vi.due_date)}
				</span>
			);
		},
	}),
	col.display({
		id: "gr_numbers",
		header: "Phiếu nhập",
		meta: { className: "font-mono text-xs max-w-48" },
		cell: ({ row: { original: vi } }) =>
			vi.gr_numbers.length > 0 ? (
				<span className="line-clamp-2" title={vi.gr_numbers.join(", ")}>
					{vi.gr_numbers.join(", ")}
				</span>
			) : (
				"—"
			),
	}),
	col.accessor("total_amount", {
		header: "Tổng thanh toán",
		meta: {
			className: "text-right whitespace-nowrap",
			headerClassName: "text-right",
		},
		cell: ({ row: { original: vi } }) => (
			<div>
				<div className="font-medium">
					{formatMoney(vi.total_amount_vnd, "VND")}
				</div>
				{vi.currency !== "VND" && (
					<div className="text-xs text-muted-foreground">
						{formatMoney(vi.total_amount, vi.currency)}
					</div>
				)}
			</div>
		),
	}),
	col.display({
		id: "payment_status",
		header: "Thanh toán",
		meta: {
			className: "text-right whitespace-nowrap",
			headerClassName: "text-right",
		},
		cell: ({ row: { original: vi } }) =>
			vi.payment_status ? (
				<div className="flex flex-col items-end gap-1">
					<StatusBadge
						status={vi.payment_status}
						map={invoicePaymentStatusMap}
					/>
					{vi.payment_status === "PARTIAL" && (
						<span className="text-xs text-muted-foreground">
							Còn {formatMoney(vi.outstanding_amount, vi.currency)}
						</span>
					)}
				</div>
			) : (
				<span className="text-muted-foreground">—</span>
			),
	}),
	col.accessor("status", {
		header: "Trạng thái",
		enableSorting: true,
		cell: ({ row: { original: vi } }) => (
			<div className="flex flex-col items-start gap-1">
				<StatusBadge status={vi.status} map={invoiceStatusMap} />
				{vi.match_status && vi.status !== "DRAFT" && (
					<StatusBadge status={vi.match_status} map={matchStatusMap} />
				)}
			</div>
		),
	}),
]);

const overdueOptions = [
	{ value: "true" as const, label: "Quá hạn trả" },
	{ value: "false" as const, label: "Không quá hạn" },
];

function VendorInvoicesPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const view = search.view ?? "invoices";
	const { setSearch, setFilter } = listSearchSetters<Search>(navigate);
	const pending = useQuery(uninvoicedQueryOptions({ page: 1, page_size: 1 }));
	const pendingCount = pending.data?.pagination.total ?? 0;

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Hoá đơn nhà cung cấp"
				description="Đối chiếu hoá đơn với phiếu mua hàng và phiếu nhập; ghi sổ để điều chỉnh giá vốn lô theo giá thực tế."
				actions={
					<Can perm="VENDOR_INVOICE_CREATE">
						<Link to="/vendor-invoices/new" className={buttonVariants()}>
							<PlusIcon />
							Tạo hoá đơn
						</Link>
					</Can>
				}
			/>

			<Tabs
				value={view}
				onValueChange={(next) =>
					navigate({
						search: next === "uninvoiced" ? { view: "uninvoiced" } : {},
						replace: true,
					})
				}
			>
				<TabsList className={SCROLL_TABS_LIST}>
					<TabsTrigger value="invoices">Hoá đơn</TabsTrigger>
					<TabsTrigger value="uninvoiced">
						Hàng chưa có hoá đơn
						{pendingCount > 0 && (
							<span className="rounded-full bg-amber-500/15 px-1.5 text-xs text-amber-800 tabular-nums dark:text-amber-300">
								{formatNumber(pendingCount)}
							</span>
						)}
					</TabsTrigger>
				</TabsList>
			</Tabs>

			{view === "uninvoiced" ? (
				<UninvoicedTab
					search={search}
					setSearch={setSearch}
					setFilter={setFilter}
				/>
			) : (
				<InvoicesTab
					search={search}
					setSearch={setSearch}
					setFilter={setFilter}
				/>
			)}
		</div>
	);
}

function InvoicesTab({
	search,
	setSearch,
	setFilter,
}: {
	search: Search;
	setSearch: (patch: Partial<Search>) => void;
	setFilter: (patch: Partial<Search>) => void;
}) {
	const canViewVendors = usePermission("VENDOR_VIEW");
	const list = useQuery(viListQueryOptions(toQuery(search)));
	const filtered =
		search.q ||
		search.status ||
		search.match_status ||
		search.vendor_id ||
		search.gr_id ||
		search.item_id ||
		search.payment_status ||
		search.overdue ||
		search.date_from ||
		search.date_to;

	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-center gap-2">
				<SearchInput
					className="w-full sm:w-72"
					value={search.q}
					onChange={(q) => setFilter({ q })}
					placeholder="Tìm số nội bộ, số hoá đơn, NCC..."
				/>
				<FilterSelect
					value={search.status}
					onChange={(status) => setFilter({ status })}
					options={invoiceStatusOptions}
					allLabel="Tất cả trạng thái"
				/>
				<FilterSelect
					value={search.match_status}
					onChange={(match_status) => setFilter({ match_status })}
					options={matchStatusOptions}
					allLabel="Mọi kết quả đối chiếu"
					className="w-52"
				/>
				<FilterSelect
					value={search.payment_status}
					onChange={(payment_status) => setFilter({ payment_status })}
					options={invoicePaymentStatusOptions}
					allLabel="Mọi tình trạng trả tiền"
					className="w-52"
				/>
				<FilterSelect
					value={search.overdue}
					onChange={(overdue) => setFilter({ overdue })}
					options={overdueOptions}
					allLabel="Mọi hạn thanh toán"
				/>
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
					label="Ngày hoá đơn"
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
				getRowId={(vi) => vi.id}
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
				rowLink={(vi) => ({
					to: "/vendor-invoices/$invoiceId",
					params: { invoiceId: vi.id },
				})}
				rowActions={(vi) => [
					copyAction("số nội bộ", vi.invoice_number),
					copyAction("số hoá đơn", vi.number),
				]}
				emptyMessage={
					filtered
						? "Không có hoá đơn nào khớp bộ lọc"
						: "Chưa có hoá đơn nhà cung cấp nào"
				}
			/>
		</div>
	);
}
