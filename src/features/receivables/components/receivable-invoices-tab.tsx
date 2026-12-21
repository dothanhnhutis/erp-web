import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { HandCoinsIcon } from "lucide-react";
import { useMemo } from "react";
import type { ReceivableInvoice } from "#/api/receivable-api";
import {
	copyAction,
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { DatePicker } from "#/components/common/date-pickers";
import { FilterSelect } from "#/components/common/filter-select";
import { SearchInput } from "#/components/common/search-input";
import { usePermission } from "#/features/auth/permissions";
import { invoiceNo, kindLabels } from "#/features/customer-invoices/constants";
import { CustomerFilter } from "#/features/customers/components/customer-filter";
import { currencyOptions } from "#/features/purchase-orders/constants";
import { DueText } from "#/features/vendor-payments/components/due-text";
import { formatDate, formatMoney } from "#/lib/format";
import { receivableInvoicesQueryOptions } from "../queries";
import { invoicesQuery, type ReceivableTabProps } from "../search";

const meta = {
	className: "text-right whitespace-nowrap tabular-nums",
	headerClassName: "text-right",
};
const overdueOptions = [
	{ value: "true" as const, label: "Đã quá hạn" },
	{ value: "false" as const, label: "Chưa quá hạn" },
];
const kindOptions = [
	{ value: "INVOICE" as const, label: kindLabels.INVOICE },
	{ value: "OPENING" as const, label: kindLabels.OPENING },
];

const col = createDataTableColumns<ReceivableInvoice>();
const buildColumns = (asOf: string | undefined, showCustomer: boolean) =>
	col.columns([
		col.accessor("invoice_number", {
			header: "Chứng từ",
			enableSorting: true,
			cell: ({ row: { original: i } }) => (
				<div>
					<div className="font-mono text-sm">{i.invoice_number}</div>
					<div className="text-xs text-muted-foreground">
						{i.kind === "OPENING" ? kindLabels.OPENING : null}
						{i.kind === "OPENING" && invoiceNo(i) ? " · " : null}
						<span className="font-mono">{invoiceNo(i)}</span>
					</div>
				</div>
			),
		}),
		...(showCustomer
			? [
					col.accessor((i) => i.customer.code, {
						id: "customer_code",
						header: "Khách hàng",
						enableSorting: true,
						cell: ({ row: { original: i } }) => (
							<div className="max-w-64 min-w-0">
								<div className="truncate">{i.customer.name}</div>
								<div className="font-mono text-xs text-muted-foreground">
									{i.customer.code}
								</div>
							</div>
						),
					}),
				]
			: []),
		col.accessor("invoice_date", {
			header: "Ngày",
			enableSorting: true,
			meta: { className: "whitespace-nowrap" },
			cell: ({ getValue }) => formatDate(getValue()),
		}),
		col.accessor("due_date", {
			header: "Hạn thanh toán",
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
			header: "Đã thu",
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

export function ReceivableInvoicesTab({
	search,
	setSearch,
	setFilter,
	fixedCustomer = false,
}: ReceivableTabProps & { fixedCustomer?: boolean }) {
	const navigate = useNavigate();
	const canViewCustomers = usePermission("CUSTOMER_VIEW");
	const canViewInvoice = usePermission("CUSTOMER_INVOICE_VIEW");
	const canCreate = usePermission("CUSTOMER_RECEIPT_CREATE");
	const columns = useMemo(
		() => buildColumns(search.as_of, !fixedCustomer),
		[search.as_of, fixedCustomer],
	);
	const list = useQuery(receivableInvoicesQueryOptions(invoicesQuery(search)));
	const filtered =
		search.q ||
		(!fixedCustomer && search.customer_id) ||
		search.kind ||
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
					placeholder={
						fixedCustomer
							? "Tìm số chứng từ, số hoá đơn..."
							: "Tìm số chứng từ, số hoá đơn, khách hàng..."
					}
				/>
				{canViewCustomers && !fixedCustomer && (
					<CustomerFilter
						value={search.customer_id}
						onChange={(customer_id) => setFilter({ customer_id })}
					/>
				)}
				<FilterSelect
					value={search.kind}
					onChange={(kind) => setFilter({ kind })}
					options={kindOptions}
					allLabel="Mọi loại chứng từ"
				/>
				<FilterSelect
					value={search.overdue}
					onChange={(next) => setFilter({ overdue: next })}
					options={overdueOptions}
					allLabel="Mọi hạn thanh toán"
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
					placeholder="Hạn thanh toán đến ngày..."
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
								to: "/customer-invoices/$invoiceId",
								params: { invoiceId: i.id },
							})
						: undefined
				}
				rowActions={(i) => [
					canCreate && {
						label: "Lập phiếu thu",
						icon: HandCoinsIcon,
						onSelect: () =>
							void navigate({
								to: "/customer-receipts/new",
								search: {
									customer_id: i.customer.id,
									currency: i.currency,
									invoice_id: i.id,
								},
							}),
					},
					copyAction("số chứng từ", i.invoice_number),
				]}
				emptyMessage={
					filtered
						? "Không có chứng từ còn nợ nào khớp bộ lọc"
						: "Không còn chứng từ nào chưa thu"
				}
			/>
		</div>
	);
}
