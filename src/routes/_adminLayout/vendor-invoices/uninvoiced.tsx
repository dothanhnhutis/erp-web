import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import type { RowSelectionState } from "@tanstack/react-table";
import { FilePlusIcon } from "lucide-react";
import { useState } from "react";
import type * as z from "zod";
import type { UninvoicedLine } from "#/api/vendor-invoice-api";
import {
	createDataTableColumns,
	DataTable,
	selectionColumn,
} from "#/components/common/data-table";
import { PageHeader } from "#/components/common/page-header";
import { SearchInput } from "#/components/common/search-input";
import { buttonVariants } from "#/components/ui/button";
import { requirePermission } from "#/features/auth/guards";
import { usePermission } from "#/features/auth/permissions";
import { ItemCell } from "#/features/stock-docs/components/line-cells";
import { MAX_PREFILL_RECEIPTS } from "#/features/vendor-invoices/constants";
import { uninvoicedQueryOptions } from "#/features/vendor-invoices/queries";
import { VendorFilter } from "#/features/vendors/components/vendor-filter";
import { dec } from "#/lib/decimal";
import { formatDateTime, formatMoney, formatNumber } from "#/lib/format";
import {
	idSearchSchema,
	listSearchSchema,
	listSearchSetters,
} from "#/lib/list-search";
import { cn } from "#/lib/utils";

// BE không sort danh sách này
const searchSchema = listSearchSchema.omit({ sort: true }).extend({
	vendor_id: idSearchSchema,
});
type Search = z.infer<typeof searchSchema>;

export const Route = createFileRoute(
	"/_adminLayout/vendor-invoices/uninvoiced",
)({
	validateSearch: searchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "VENDOR_INVOICE_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchQuery(uninvoicedQueryOptions(deps));
	},
	component: UninvoicedPage,
});

const right = {
	className: "text-right whitespace-nowrap",
	headerClassName: "text-right",
};
const col = createDataTableColumns<UninvoicedLine>();
const columns = col.columns([
	selectionColumn<UninvoicedLine>(),
	col.display({
		id: "gr",
		header: "Phiếu nhập",
		cell: ({ row: { original: line } }) => (
			<div className="whitespace-nowrap">
				<Link
					to="/goods-receipts/$grId"
					params={{ grId: line.gr_id }}
					className="font-mono text-sm hover:underline"
					onClick={(e) => e.stopPropagation()}
				>
					{line.gr_number}
				</Link>{" "}
				<span className="text-xs text-muted-foreground">#{line.line_no}</span>
				<div className="text-xs text-muted-foreground">
					{formatDateTime(line.received_at)}
				</div>
			</div>
		),
	}),
	col.display({
		id: "vendor",
		header: "Nhà cung cấp",
		cell: ({ row: { original: line } }) => (
			<div className="min-w-0 max-w-56">
				<div className="truncate">{line.vendor.name}</div>
				<div className="font-mono text-xs text-muted-foreground">
					{line.vendor.code} · {line.po_number}
				</div>
			</div>
		),
	}),
	col.display({
		id: "item",
		header: "Hàng hoá",
		cell: ({ row: { original: line } }) => (
			<div>
				<ItemCell item={line.item} />
				{line.lot_code && (
					<div className="font-mono text-xs text-muted-foreground">
						{line.lot_code}
					</div>
				)}
			</div>
		),
	}),
	col.display({
		id: "received",
		header: "Đã nhận",
		meta: right,
		cell: ({ row: { original: line } }) =>
			`${formatNumber(line.received_qty)} ${line.uom_code}`,
	}),
	col.display({
		id: "invoiced",
		header: "Đã lập HĐ",
		meta: right,
		cell: ({ row: { original: line } }) =>
			Number(line.invoiced_qty) === 0 ? (
				<span className="text-muted-foreground">—</span>
			) : (
				`${formatNumber(line.invoiced_qty)} ${line.uom_code}`
			),
	}),
	col.display({
		id: "remaining",
		header: "Chưa lập HĐ",
		meta: { ...right, className: `${right.className} font-medium` },
		cell: ({ row: { original: line } }) =>
			`${formatNumber(line.remaining_qty)} ${line.uom_code}`,
	}),
	col.display({
		id: "amount",
		header: "Giá trị còn lại",
		meta: right,
		cell: ({ row: { original: line } }) => (
			<>
				{formatMoney(
					dec.mul(line.remaining_qty, line.unit_cost, 2),
					line.currency,
				)}
				<div className="text-xs text-muted-foreground">
					{formatMoney(line.unit_cost, line.currency)} / {line.uom_code}
				</div>
			</>
		),
	}),
]);

/**
 * Hàng đã về (phiếu nhập theo PO đã ghi sổ) còn chưa lập hoá đơn NCC. Chọn dòng của cùng
 * một NCC → lập hoá đơn điền sẵn phần còn lại của các phiếu nhập chứa dòng đó.
 */
function UninvoicedPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const canCreate = usePermission("VENDOR_INVOICE_CREATE");
	const canViewVendors = usePermission("VENDOR_VIEW");
	const list = useQuery(uninvoicedQueryOptions(search));
	const [selection, setSelection] = useState<RowSelectionState>({});

	const { setSearch, setFilter: applyFilter } =
		listSearchSetters<Search>(navigate);
	// Đổi bộ lọc → bỏ các dòng đang chọn
	const setFilter = (patch: Partial<Search>) => {
		setSelection({});
		applyFilter(patch);
	};

	const selected = (list.data?.items ?? []).filter(
		(line) => selection[line.gr_line_id],
	);
	const vendorIds = [...new Set(selected.map((line) => line.vendor.id))];
	const grIds = [...new Set(selected.map((line) => line.gr_id))];
	const blockedReason =
		vendorIds.length > 1
			? "Chỉ lập một hoá đơn cho một nhà cung cấp — chọn dòng của cùng NCC"
			: grIds.length > MAX_PREFILL_RECEIPTS
				? `Tối đa ${MAX_PREFILL_RECEIPTS} phiếu nhập mỗi hoá đơn`
				: undefined;

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				back={{ to: "/vendor-invoices", label: "Hoá đơn NCC" }}
				title="Hàng chưa có hoá đơn"
				description="Dòng phiếu nhập theo PO đã ghi sổ còn lượng chưa lập hoá đơn NCC (chỉ tính hoá đơn chờ duyệt / đã ghi sổ)."
				actions={
					canCreate &&
					selected.length > 0 && (
						<Link
							to="/vendor-invoices/new"
							search={{ vendor_id: vendorIds[0], gr_ids: grIds }}
							disabled={!!blockedReason}
							title={blockedReason}
							className={cn(
								buttonVariants(),
								blockedReason && "pointer-events-none opacity-50",
							)}
						>
							<FilePlusIcon />
							Lập hoá đơn ({grIds.length} phiếu nhập)
						</Link>
					)
				}
			/>

			<div className="flex flex-wrap items-center gap-2">
				<SearchInput
					className="w-full sm:w-72"
					value={search.q}
					onChange={(q) => setFilter({ q })}
					placeholder="Tìm số phiếu nhập / PO, mã hàng..."
				/>
				{canViewVendors && (
					<VendorFilter
						value={search.vendor_id}
						onChange={(vendor_id) => setFilter({ vendor_id })}
					/>
				)}
				{blockedReason && (
					<span className="text-sm text-destructive">{blockedReason}</span>
				)}
			</div>

			<DataTable
				columns={columns}
				data={list.data?.items}
				getRowId={(line) => line.gr_line_id}
				isLoading={list.isPending}
				isFetching={list.isFetching}
				error={list.error}
				onRetry={() => list.refetch()}
				pagination={list.data?.pagination}
				onPageChange={(page) => setSearch({ page })}
				onPageSizeChange={(page_size) =>
					setSearch({ page_size, page: undefined })
				}
				rowSelection={selection}
				onRowSelectionChange={setSelection}
				enableRowSelection={canCreate}
				emptyMessage={
					search.q || search.vendor_id
						? "Không có dòng nào khớp bộ lọc"
						: "Mọi phiếu nhập theo PO đã được lập hoá đơn đủ"
				}
			/>
		</div>
	);
}
