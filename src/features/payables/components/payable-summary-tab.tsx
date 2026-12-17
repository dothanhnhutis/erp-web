import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { ReceiptTextIcon } from "lucide-react";
import type { PayableSummary, VendorPayable } from "#/api/payable-api";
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
import { payableSummaryQueryOptions } from "#/features/vendor-payments/queries";
import { dec } from "#/lib/decimal";
import { formatMoney } from "#/lib/format";
import { cn } from "#/lib/utils";
import { agingBuckets, overdueTotal } from "../aging";
import type { PayableTabProps } from "../search";

const meta = {
	className: "text-right whitespace-nowrap tabular-nums",
	headerClassName: "text-right",
};
const strong = { ...meta, className: `${meta.className} font-medium` };
const col = createDataTableColumns<VendorPayable>();
const columns = col.columns([
	col.display({
		id: "vendor",
		header: "Nhà cung cấp",
		cell: ({ row: { original: r } }) => (
			<div className="max-w-64 min-w-0">
				<div className="truncate">{r.vendor.name}</div>
				<div className="font-mono text-xs text-muted-foreground">
					{r.vendor.code} · {r.currency}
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
		header: "Trả trước",
		meta,
		cell: ({ row: { original: r } }) =>
			dec.isZero(r.advance) ? (
				<span className="text-muted-foreground">—</span>
			) : (
				formatMoney(r.advance, r.currency)
			),
	}),
	col.accessor("net", {
		header: "Còn phải trả",
		meta: strong,
		cell: ({ row: { original: r } }) => formatMoney(r.net, r.currency),
	}),
]);

export function PayableSummaryTab({ search, setFilter }: PayableTabProps) {
	const navigate = useNavigate();
	const canCreate = usePermission("VENDOR_PAYMENT_CREATE");
	const summary = useQuery(
		payableSummaryQueryOptions({ as_of: search.as_of, q: search.q }),
	);

	return (
		<div className="space-y-4">
			<SearchInput
				className="w-full sm:w-72"
				value={search.q}
				onChange={(q) => setFilter({ q })}
				placeholder="Tìm mã / tên nhà cung cấp..."
			/>
			{(summary.data?.totals.length ?? 0) > 0 && (
				<div className="grid gap-4 lg:grid-cols-2">
					{summary.data?.totals.map((t) => (
						<TotalCard key={t.currency} total={t} />
					))}
				</div>
			)}
			<DataTable
				mobileCards
				columns={columns}
				data={summary.data?.items}
				getRowId={(r) => `${r.vendor.id}-${r.currency}`}
				isLoading={summary.isPending}
				isFetching={summary.isFetching}
				error={summary.error}
				onRetry={() => summary.refetch()}
				rowLink={(r) => ({
					to: "/payables",
					search: {
						view: "invoices",
						as_of: search.as_of,
						vendor_id: r.vendor.id,
						currency: r.currency,
					},
				})}
				rowActions={(r) => [
					canCreate &&
						dec.sign(r.outstanding) > 0 && {
							label: "Lập phiếu chi",
							icon: ReceiptTextIcon,
							onSelect: () =>
								void navigate({
									to: "/vendor-payments/new",
									search: { vendor_id: r.vendor.id, currency: r.currency },
								}),
						},
				]}
				emptyMessage={
					search.q
						? "Không có nhà cung cấp nào khớp từ khoá còn công nợ"
						: "Không còn công nợ nào"
				}
			/>
		</div>
	);
}

function TotalCard({ total }: { total: PayableSummary["totals"][number] }) {
	const rows = [
		{ label: "Tổng còn nợ", value: total.outstanding },
		{ label: "Trong đó quá hạn", value: overdueTotal(total), late: true },
		{ label: "Đã trả trước", value: total.advance },
	];
	return (
		<Card>
			<CardHeader>
				<CardDescription>Còn phải trả ({total.currency})</CardDescription>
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
