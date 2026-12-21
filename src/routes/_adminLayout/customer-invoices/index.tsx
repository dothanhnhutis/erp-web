import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import * as z from "zod";
import type {
	CustomerInvoice,
	InvoiceableLine,
} from "#/api/customer-invoice-api";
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
import {
	CUSTOMER_INVOICE_KINDS,
	CUSTOMER_INVOICE_STATUSES,
	ciStatusMap,
	ciStatusOptions,
	collectStatusMap,
	collectStatusOptions,
	invoiceNo,
	kindMap,
	kindOptions,
} from "#/features/customer-invoices/constants";
import {
	ciListQueryOptions,
	invoiceableQueryOptions,
} from "#/features/customer-invoices/queries";
import { CustomerFilter } from "#/features/customers/components/customer-filter";
import { INVOICE_PAYMENT_STATUSES } from "#/features/vendor-payments/constants";
import { dec } from "#/lib/decimal";
import {
	formatDate,
	formatDateTime,
	formatMoney,
	formatNumber,
	formatPrice,
	todayVN,
} from "#/lib/format";
import {
	enumSearch,
	idSearchSchema,
	listSearchSchema,
	listSearchSetters,
} from "#/lib/list-search";
import { cn } from "#/lib/utils";

const dateSchema = z.iso.date().optional().catch(undefined);
const searchSchema = listSearchSchema.extend({
	kind: enumSearch(CUSTOMER_INVOICE_KINDS),
	status: enumSearch(CUSTOMER_INVOICE_STATUSES),
	customer_id: idSearchSchema,
	payment_status: enumSearch(INVOICE_PAYMENT_STATUSES),
	date_from: dateSchema,
	date_to: dateSchema,
	view: enumSearch(["invoiceable"]),
});
type Search = z.infer<typeof searchSchema>;

const toQuery = ({ view: _, ...rest }: Search) => rest;

export const Route = createFileRoute("/_adminLayout/customer-invoices/")({
	validateSearch: searchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "CUSTOMER_INVOICE_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		if (deps.view !== "invoiceable")
			void context.queryClient.prefetchQuery(ciListQueryOptions(toQuery(deps)));
	},
	component: CustomerInvoicesPage,
});

const money = {
	className: "text-right whitespace-nowrap",
	headerClassName: "text-right",
};

const col = createDataTableColumns<CustomerInvoice>();
const columns = col.columns([
	col.accessor("invoice_number", {
		header: "Số nội bộ",
		enableSorting: true,
		cell: ({ row: { original: ci } }) => (
			<div className="flex flex-col items-start gap-1">
				<span className="font-mono text-sm">{ci.invoice_number}</span>
				{ci.kind !== "INVOICE" && (
					<StatusBadge status={ci.kind} map={kindMap} />
				)}
			</div>
		),
	}),
	col.accessor((ci) => ci.customer.code, {
		id: "customer_code",
		header: "Khách hàng",
		enableSorting: true,
		cell: ({ row: { original: ci } }) => (
			<div className="max-w-64 min-w-0">
				<div className="truncate">{ci.customer.name}</div>
				<div className="font-mono text-xs text-muted-foreground">
					{ci.customer.code}
				</div>
			</div>
		),
	}),
	col.display({
		id: "number",
		header: "Ký hiệu / số HĐ",
		meta: { className: "font-mono text-xs whitespace-nowrap" },
		cell: ({ row: { original: ci } }) =>
			invoiceNo(ci) ?? <span className="text-muted-foreground">—</span>,
	}),
	col.accessor("invoice_date", {
		header: "Ngày",
		enableSorting: true,
		meta: { className: "whitespace-nowrap" },
		cell: ({ getValue }) => formatDate(getValue()),
	}),
	col.accessor("due_date", {
		header: "Hạn TT",
		enableSorting: true,
		meta: { className: "whitespace-nowrap" },
		cell: ({ row: { original: ci } }) => {
			if (!ci.due_date) return <span className="text-muted-foreground">—</span>;
			const overdue =
				ci.status === "POSTED" &&
				ci.payment_status !== "PAID" &&
				ci.due_date < todayVN();
			return (
				<span className={cn(overdue && "text-destructive")}>
					{formatDate(ci.due_date)}
				</span>
			);
		},
	}),
	col.display({
		id: "refs",
		header: "Chứng từ liên quan",
		meta: { className: "font-mono text-xs max-w-48" },
		cell: ({ row: { original: ci } }) => {
			const refs = [
				...(ci.original_invoice ? [ci.original_invoice.invoice_number] : []),
				...ci.so_numbers,
				...ci.issue_numbers,
				...ci.return_numbers,
			];
			return refs.length > 0 ? (
				<span className="line-clamp-2" title={refs.join(", ")}>
					{refs.join(", ")}
				</span>
			) : (
				"—"
			);
		},
	}),
	col.accessor("total_amount", {
		header: "Tổng tiền",
		enableSorting: true,
		meta: money,
		cell: ({ row: { original: ci } }) => (
			<div>
				<div className="font-medium">
					{ci.kind === "CREDIT_NOTE" && "−"}
					{formatMoney(ci.total_amount_vnd, "VND")}
				</div>
				{ci.currency !== "VND" && (
					<div className="text-xs text-muted-foreground">
						{formatMoney(ci.total_amount, ci.currency)}
					</div>
				)}
			</div>
		),
	}),
	col.display({
		id: "payment_status",
		header: "Thu tiền",
		meta: {
			className: "text-right whitespace-nowrap",
			headerClassName: "text-right",
		},
		cell: ({ row: { original: ci } }) => {
			if (ci.payment_status)
				return (
					<div className="flex flex-col items-end gap-1">
						<StatusBadge status={ci.payment_status} map={collectStatusMap} />
						{ci.payment_status === "PARTIAL" && (
							<span className="text-xs text-muted-foreground">
								Còn {formatMoney(ci.outstanding_amount, ci.currency)}
							</span>
						)}
					</div>
				);
			if (
				ci.kind === "CREDIT_NOTE" &&
				ci.status === "POSTED" &&
				dec.sign(ci.unapplied_amount) > 0
			)
				return (
					<span className="text-xs text-muted-foreground">
						Còn dư {formatMoney(ci.unapplied_amount, ci.currency)}
					</span>
				);
			return <span className="text-muted-foreground">—</span>;
		},
	}),
	col.accessor("status", {
		header: "Trạng thái",
		enableSorting: true,
		cell: ({ getValue }) => (
			<StatusBadge status={getValue()} map={ciStatusMap} />
		),
	}),
]);

function CustomerInvoicesPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const view = search.view ?? "invoices";
	const { setSearch, setFilter } = listSearchSetters<Search>(navigate);

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Hoá đơn bán"
				description="Hoá đơn bán, hoá đơn điều chỉnh giảm và số dư nợ đầu kỳ của khách hàng; ghi sổ thì mới tính vào công nợ."
				actions={
					<Can perm="CUSTOMER_INVOICE_CREATE">
						<Link
							to="/customer-invoices/new"
							search={{ kind: "OPENING", customer_id: search.customer_id }}
							className={buttonVariants({ variant: "outline" })}
						>
							<PlusIcon />
							Số dư đầu kỳ
						</Link>
						<Link
							to="/customer-invoices/new"
							search={{ customer_id: search.customer_id }}
							className={buttonVariants()}
						>
							<PlusIcon />
							Tạo hoá đơn bán
						</Link>
					</Can>
				}
			/>

			<Tabs
				value={view}
				onValueChange={(next) =>
					navigate({
						search: {
							view: next === "invoiceable" ? "invoiceable" : undefined,
							customer_id: search.customer_id,
						},
						replace: true,
					})
				}
			>
				<TabsList className={SCROLL_TABS_LIST}>
					<TabsTrigger value="invoices">Chứng từ</TabsTrigger>
					<TabsTrigger value="invoiceable">
						Hàng đã giao chưa lập HĐ
					</TabsTrigger>
				</TabsList>
			</Tabs>

			{view === "invoiceable" ? (
				<InvoiceableTab search={search} setFilter={setFilter} />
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
	const canViewCustomers = usePermission("CUSTOMER_VIEW");
	const list = useQuery(ciListQueryOptions(toQuery(search)));
	const filtered =
		search.q ||
		search.kind ||
		search.status ||
		search.customer_id ||
		search.payment_status ||
		search.date_from ||
		search.date_to;

	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-center gap-2">
				<SearchInput
					className="w-full sm:w-72"
					value={search.q}
					onChange={(q) => setFilter({ q })}
					placeholder="Tìm số nội bộ, số hoá đơn, khách hàng..."
				/>
				<FilterSelect
					value={search.kind}
					onChange={(kind) => setFilter({ kind })}
					options={kindOptions}
					allLabel="Mọi loại chứng từ"
				/>
				<FilterSelect
					value={search.status}
					onChange={(status) => setFilter({ status })}
					options={ciStatusOptions}
					allLabel="Tất cả trạng thái"
				/>
				<FilterSelect
					value={search.payment_status}
					onChange={(payment_status) => setFilter({ payment_status })}
					options={collectStatusOptions}
					allLabel="Mọi tình trạng thu tiền"
					className="w-52"
				/>
				{canViewCustomers && (
					<CustomerFilter
						value={search.customer_id}
						onChange={(customer_id) => setFilter({ customer_id })}
					/>
				)}
				<DateRangeFilter
					label="Ngày chứng từ"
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
				getRowId={(ci) => ci.id}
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
				rowLink={(ci) => ({
					to: "/customer-invoices/$invoiceId",
					params: { invoiceId: ci.id },
				})}
				rowActions={(ci) => [
					copyAction("số nội bộ", ci.invoice_number),
					!!ci.number && copyAction("số hoá đơn", ci.number),
				]}
				emptyMessage={
					filtered
						? "Không có chứng từ nào khớp bộ lọc"
						: "Chưa có hoá đơn bán nào"
				}
			/>
		</div>
	);
}

const lineCol = createDataTableColumns<InvoiceableLine>();
const lineColumns = lineCol.columns([
	lineCol.accessor("issue_number", {
		header: "Phiếu xuất",
		cell: ({ row: { original: l } }) => (
			<div>
				<div className="font-mono text-sm">
					{l.issue_number} #{l.line_no}
				</div>
				<div className="text-xs text-muted-foreground">
					{formatDateTime(l.issued_at)}
				</div>
			</div>
		),
	}),
	lineCol.display({
		id: "customer",
		header: "Khách hàng",
		cell: ({ row: { original: l } }) => (
			<div className="max-w-56 min-w-0">
				<div className="truncate">{l.customer.name}</div>
				<div className="font-mono text-xs text-muted-foreground">
					{l.customer.code}
				</div>
			</div>
		),
	}),
	lineCol.display({
		id: "item",
		header: "Hàng hoá",
		cell: ({ row: { original: l } }) => (
			<div className="max-w-64 min-w-0">
				<div className="truncate">
					<span className="font-mono">{l.item.code}</span> — {l.item.name}
				</div>
				<div className="font-mono text-xs text-muted-foreground">
					{l.so_number ?? "Không theo đơn bán"}
					{l.lot_code && ` · lô ${l.lot_code}`}
				</div>
			</div>
		),
	}),
	lineCol.accessor("remaining_qty", {
		header: "Chưa lập HĐ",
		meta: money,
		cell: ({ row: { original: l } }) => (
			<div>
				{formatNumber(l.remaining_qty)} {l.uom_code}
				<div className="text-xs text-muted-foreground">
					đã giao {formatNumber(l.issued_qty)}
				</div>
			</div>
		),
	}),
	lineCol.accessor("unit_price", {
		header: "Đơn giá",
		meta: money,
		cell: ({ row: { original: l } }) =>
			l.unit_price === null ? (
				<span className="text-muted-foreground">Chưa có giá</span>
			) : (
				formatPrice(l.unit_price, l.currency)
			),
	}),
]);

function InvoiceableTab({
	search,
	setFilter,
}: {
	search: Search;
	setFilter: (patch: Partial<Search>) => void;
}) {
	const canViewCustomers = usePermission("CUSTOMER_VIEW");
	const canCreate = usePermission("CUSTOMER_INVOICE_CREATE");
	const navigate = Route.useNavigate();
	const lines = useQuery(
		invoiceableQueryOptions(search.customer_id ?? "", search.q),
	);

	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-center gap-2">
				<SearchInput
					className="w-full sm:w-72"
					value={search.q}
					onChange={(q) => setFilter({ q })}
					placeholder="Tìm số phiếu xuất, đơn bán, mã hàng..."
				/>
				{canViewCustomers && (
					<CustomerFilter
						value={search.customer_id}
						onChange={(customer_id) => setFilter({ customer_id })}
					/>
				)}
			</div>
			<DataTable
				mobileCards
				columns={lineColumns}
				data={lines.data}
				getRowId={(l) => l.issue_line_id}
				isLoading={lines.isPending}
				isFetching={lines.isFetching}
				error={lines.error}
				onRetry={() => lines.refetch()}
				rowActions={(l) => [
					canCreate && {
						label: "Lập hoá đơn cho khách này",
						icon: PlusIcon,
						onSelect: () =>
							void navigate({
								to: "/customer-invoices/new",
								search: { customer_id: l.customer.id },
							}),
					},
					copyAction("số phiếu xuất", l.issue_number),
				]}
				emptyMessage="Không còn hàng đã giao nào chưa lập hoá đơn"
			/>
		</div>
	);
}
