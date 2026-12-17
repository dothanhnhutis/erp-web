import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { ReceiptTextIcon } from "lucide-react";
import { useMemo } from "react";
import type { PayableInvoice } from "#/api/payable-api";
import {
	copyAction,
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { DatePicker } from "#/components/common/date-pickers";
import { FilterSelect } from "#/components/common/filter-select";
import { SearchInput } from "#/components/common/search-input";
import { usePermission } from "#/features/auth/permissions";
import { currencyOptions } from "#/features/purchase-orders/constants";
import { DueText } from "#/features/vendor-payments/components/due-text";
import { payableInvoicesQueryOptions } from "#/features/vendor-payments/queries";
import { VendorFilter } from "#/features/vendors/components/vendor-filter";
import { formatDate, formatMoney } from "#/lib/format";
import { toBoolFilter } from "#/lib/list-search";
import type { PayableTabProps } from "../search";

const meta = {
	className: "text-right whitespace-nowrap tabular-nums",
	headerClassName: "text-right",
};
const overdueOptions = [
	{ value: "true" as const, label: "Đã quá hạn" },
	{ value: "false" as const, label: "Chưa quá hạn" },
];

const col = createDataTableColumns<PayableInvoice>();
const buildColumns = (asOf: string | undefined) =>
	col.columns([
		col.accessor("invoice_number", {
			header: "Hoá đơn",
			enableSorting: true,
			cell: ({ row: { original: i } }) => (
				<div>
					<div className="font-mono text-sm">{i.invoice_number}</div>
					<div className="font-mono text-xs text-muted-foreground">
						{i.series ? `${i.series} · ${i.number}` : i.number}
					</div>
				</div>
			),
		}),
		col.accessor((i) => i.vendor.code, {
			id: "vendor_code",
			header: "Nhà cung cấp",
			enableSorting: true,
			cell: ({ row: { original: i } }) => (
				<div className="max-w-64 min-w-0">
					<div className="truncate">{i.vendor.name}</div>
					<div className="font-mono text-xs text-muted-foreground">
						{i.vendor.code}
					</div>
				</div>
			),
		}),
		col.accessor("invoice_date", {
			header: "Ngày HĐ",
			enableSorting: true,
			meta: { className: "whitespace-nowrap" },
			cell: ({ getValue }) => formatDate(getValue()),
		}),
		col.accessor("due_date", {
			header: "Hạn trả",
			enableSorting: true,
			meta: { className: "whitespace-nowrap" },
			cell: ({ getValue }) => <DueText due={getValue()} asOf={asOf} />,
		}),
		col.accessor("total_amount", {
			header: "Tổng tiền",
			meta,
			cell: ({ row: { original: i } }) =>
				formatMoney(i.total_amount, i.currency),
		}),
		col.accessor("paid_amount", {
			header: "Đã trả",
			meta,
			cell: ({ row: { original: i } }) =>
				formatMoney(i.paid_amount, i.currency),
		}),
		col.accessor("outstanding_amount", {
			header: "Còn nợ",
			enableSorting: true,
			meta: { ...meta, className: `${meta.className} font-medium` },
			cell: ({ row: { original: i } }) =>
				formatMoney(i.outstanding_amount, i.currency),
		}),
	]);

export function PayableInvoicesTab({
	search,
	setSearch,
	setFilter,
}: PayableTabProps) {
	const navigate = useNavigate();
	const canViewVendors = usePermission("VENDOR_VIEW");
	const canViewInvoice = usePermission("VENDOR_INVOICE_VIEW");
	const canCreate = usePermission("VENDOR_PAYMENT_CREATE");
	const columns = useMemo(() => buildColumns(search.as_of), [search.as_of]);
	const { view: _, overdue, ...rest } = search;
	const list = useQuery(
		payableInvoicesQueryOptions({ ...rest, overdue: toBoolFilter(overdue) }),
	);
	const filtered =
		search.q ||
		search.vendor_id ||
		search.currency ||
		search.overdue ||
		search.due_to;

	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-center gap-2">
				<SearchInput
					className="w-full sm:w-72"
					value={search.q}
					onChange={(q) => setFilter({ q })}
					placeholder="Tìm số hoá đơn, NCC..."
				/>
				{canViewVendors && (
					<VendorFilter
						value={search.vendor_id}
						onChange={(vendor_id) => setFilter({ vendor_id })}
					/>
				)}
				<FilterSelect
					value={search.overdue}
					onChange={(next) => setFilter({ overdue: next })}
					options={overdueOptions}
					allLabel="Mọi hạn trả"
				/>
				<FilterSelect
					value={search.currency}
					onChange={(currency) => setFilter({ currency })}
					options={currencyOptions}
					allLabel="Mọi loại tiền"
				/>
				<DatePicker
					value={search.due_to ?? ""}
					onChange={(date) => setFilter({ due_to: date || undefined })}
					placeholder="Hạn trả đến ngày..."
					className="w-full sm:w-52"
					clearable
				/>
			</div>
			<DataTable
				mobileCards
				columns={columns}
				data={list.data?.items}
				getRowId={(i) => i.id}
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
				rowLink={
					canViewInvoice
						? (i) => ({
								to: "/vendor-invoices/$invoiceId",
								params: { invoiceId: i.id },
							})
						: undefined
				}
				rowActions={(i) => [
					canCreate && {
						label: "Lập phiếu chi",
						icon: ReceiptTextIcon,
						onSelect: () =>
							void navigate({
								to: "/vendor-payments/new",
								search: {
									vendor_id: i.vendor.id,
									currency: i.currency,
									invoice_id: i.id,
								},
							}),
					},
					copyAction("số hoá đơn", i.invoice_number),
				]}
				emptyMessage={
					filtered
						? "Không có hoá đơn còn nợ nào khớp bộ lọc"
						: "Không còn hoá đơn nào chưa trả"
				}
			/>
		</div>
	);
}
