import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { FileTextIcon, HandCoinsIcon } from "lucide-react";
import type {
	CustomerReceivable,
	ReceivableSummary,
} from "#/api/receivable-api";
import {
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { SearchInput } from "#/components/common/search-input";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { usePermission } from "#/features/auth/permissions";
import { agingBuckets, overdueTotal } from "#/features/payables/aging";
import { dec } from "#/lib/decimal";
import { formatMoney } from "#/lib/format";
import { cn } from "#/lib/utils";
import { receivableSummaryQueryOptions } from "../queries";
import { type ReceivableTabProps, summaryQuery } from "../search";

const meta = {
	className: "text-right whitespace-nowrap tabular-nums",
	headerClassName: "text-right",
};
const strong = { ...meta, className: `${meta.className} font-medium` };
const col = createDataTableColumns<CustomerReceivable>();
const receivableColumns = col.columns([
	col.display({
		id: "customer",
		header: "Khách hàng",
		cell: ({ row: { original: r } }) => (
			<div className="max-w-64 min-w-0">
				<div className="truncate">{r.customer.name}</div>
				<div className="font-mono text-xs text-muted-foreground">
					{r.customer.code} · {r.currency}
				</div>
			</div>
		),
	}),
	...agingBuckets.map((bucket) =>
		col.display({
			id: bucket.key,
			header: bucket.label,
			meta,
			cell: ({ row: { original: r } }) =>
				dec.isZero(r[bucket.key]) ? (
					<span className="text-muted-foreground">—</span>
				) : (
					<span className={cn(bucket.overdue && "text-destructive")}>
						{formatMoney(r[bucket.key], r.currency)}
					</span>
				),
		}),
	),
	col.accessor("outstanding", {
		header: "Tổng còn nợ",
		meta: strong,
		cell: ({ row: { original: r } }) => formatMoney(r.outstanding, r.currency),
	}),
	col.accessor("advance", {
		header: "Khách trả trước",
		meta,
		cell: ({ row: { original: r } }) =>
			dec.isZero(r.advance) ? (
				<span className="text-muted-foreground">—</span>
			) : (
				formatMoney(r.advance, r.currency)
			),
	}),
	col.accessor("net", {
		header: "Còn phải thu",
		meta: strong,
		cell: ({ row: { original: r } }) => formatMoney(r.net, r.currency),
	}),
]);

export function ReceivableSummaryTab({
	search,
	setFilter,
}: ReceivableTabProps) {
	const navigate = useNavigate();
	const canCreate = usePermission("CUSTOMER_RECEIPT_CREATE");
	const summary = useQuery(receivableSummaryQueryOptions(summaryQuery(search)));

	return (
		<div className="space-y-4">
			<SearchInput
				className="w-full sm:w-72"
				value={search.q}
				onChange={(q) => setFilter({ q })}
				placeholder="Tìm mã / tên khách hàng..."
			/>
			{(summary.data?.totals.length ?? 0) > 0 && (
				<div className="grid gap-4 lg:grid-cols-2">
					{summary.data?.totals.map((t) => (
						<ReceivableTotalCard key={t.currency} total={t} />
					))}
				</div>
			)}
			<DataTable
				mobileCards
				columns={receivableColumns}
				data={summary.data?.items}
				getRowId={(r) => `${r.customer.id}-${r.currency}`}
				isLoading={summary.isPending}
				isFetching={summary.isFetching}
				error={summary.error}
				onRetry={() => summary.refetch()}
				rowLink={(r) => ({
					to: "/receivables",
					search: {
						view: "invoices",
						as_of: search.as_of,
						customer_id: r.customer.id,
						currency: r.currency,
					},
				})}
				rowActions={(r) => [
					canCreate &&
						dec.sign(r.outstanding) > 0 && {
							label: "Lập phiếu thu",
							icon: HandCoinsIcon,
							onSelect: () =>
								void navigate({
									to: "/customer-receipts/new",
									search: { customer_id: r.customer.id, currency: r.currency },
								}),
						},
					{
						label: "Biên bản đối chiếu",
						icon: FileTextIcon,
						onSelect: () =>
							void navigate({
								to: "/customers/$customerId/statement",
								params: { customerId: r.customer.id },
								search: { currency: r.currency, to: search.as_of },
							}),
					},
				]}
				emptyMessage={
					search.q
						? "Không có khách hàng nào khớp từ khoá còn công nợ"
						: "Không còn công nợ nào"
				}
			/>
		</div>
	);
}

export function ReceivableTotalCard({
	total,
	title = "Còn phải thu",
}: {
	total: ReceivableSummary["totals"][number];
	title?: string;
}) {
	const rows = [
		{ label: "Tổng còn nợ", value: total.outstanding },
		{ label: "Trong đó quá hạn", value: overdueTotal(total), late: true },
		{ label: "Khách trả trước", value: total.advance },
	];
	return (
		<Card>
			<CardHeader>
				<CardDescription>
					{title} ({total.currency})
				</CardDescription>
				<CardTitle className="text-2xl tabular-nums">
					{formatMoney(total.net, total.currency)}
				</CardTitle>
			</CardHeader>
			<CardContent>
				<dl className="grid grid-cols-3 gap-2 text-sm">
					{rows.map(({ label, value, late }) => (
						<div key={label} className="min-w-0">
							<dt className="text-xs text-muted-foreground">{label}</dt>
							<dd
								className={cn(
									"font-medium break-words tabular-nums",
									late && !dec.isZero(value) && "text-destructive",
								)}
							>
								{formatMoney(value, total.currency)}
							</dd>
						</div>
					))}
				</dl>
			</CardContent>
		</Card>
	);
}
