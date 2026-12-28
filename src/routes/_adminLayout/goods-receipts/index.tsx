import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import * as z from "zod";
import type { GoodsReceipt } from "#/api/goods-receipt-api";
import {
	copyAction,
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { DateRangeFilter } from "#/components/common/date-range-filter";
import { FilterSelect } from "#/components/common/filter-select";
import { NameCell } from "#/components/common/name-cell";
import { PageHeader } from "#/components/common/page-header";
import { SearchInput } from "#/components/common/search-input";
import { StatusBadge } from "#/components/common/status-badge";
import { buttonVariants } from "#/components/ui/button";
import { requirePermission } from "#/features/auth/guards";
import { Can, usePermission } from "#/features/auth/permissions";
import {
	grSourceLabels,
	grSourceOptions,
} from "#/features/goods-receipts/constants";
import { grListQueryOptions } from "#/features/goods-receipts/queries";
import { ItemFilter } from "#/features/items/components/item-filter";
import {
	STOCK_DOC_STATUSES,
	stockDocStatusMap,
	stockDocStatusOptions,
} from "#/features/stock-docs/constants";
import { VendorFilter } from "#/features/vendors/components/vendor-filter";
import { formatDateTime, formatMoney } from "#/lib/format";
import {
	enumSearch,
	idSearchSchema,
	listSearchSchema,
	listSearchSetters,
} from "#/lib/list-search";

const dateSchema = z.iso.date().optional().catch(undefined);
const searchSchema = listSearchSchema.extend({
	status: enumSearch(STOCK_DOC_STATUSES),
	source_type: z.enum(["PURCHASE_ORDER", "DIRECT"]).optional().catch(undefined),
	vendor_id: idSearchSchema,
	po_id: idSearchSchema,
	item_id: idSearchSchema,
	date_from: dateSchema,
	date_to: dateSchema,
});
type Search = z.infer<typeof searchSchema>;

export const Route = createFileRoute("/_adminLayout/goods-receipts/")({
	validateSearch: searchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "GOODS_RECEIPT_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchQuery(grListQueryOptions(deps));
	},
	component: GoodsReceiptsPage,
});

const col = createDataTableColumns<GoodsReceipt>();
const columns = col.columns([
	col.accessor("gr_number", {
		header: "Số phiếu",
		enableSorting: true,
		meta: { className: "font-mono text-sm" },
	}),
	col.accessor("received_at", {
		header: "Nhận lúc",
		enableSorting: true,
		meta: { className: "whitespace-nowrap" },
		cell: ({ getValue }) => formatDateTime(getValue()),
	}),
	col.accessor((gr) => gr.vendor?.code ?? "", {
		id: "vendor_code",
		header: "Nhà cung cấp / người bán",
		enableSorting: true,
		cell: ({ row: { original: gr } }) => (
			<NameCell
				name={gr.vendor ? gr.vendor.name : (gr.seller_name ?? "—")}
				code={gr.vendor?.code}
				note={
					gr.vendor
						? grSourceLabels[gr.source_type]
						: `Mua lẻ · ${grSourceLabels[gr.source_type]}`
				}
			/>
		),
	}),
	col.display({
		id: "po_numbers",
		header: "Phiếu mua hàng",
		meta: { className: "font-mono text-xs" },
		cell: ({ row: { original: gr } }) =>
			gr.po_numbers.length > 0 ? gr.po_numbers.join(", ") : "—",
	}),
	col.display({
		id: "invoice",
		header: "Hoá đơn",
		meta: { className: "text-xs whitespace-nowrap text-muted-foreground" },
		cell: ({ row: { original: gr } }) => gr.invoice_no ?? "—",
	}),
	col.accessor("total_amount_vnd", {
		header: "Tổng (VND)",
		meta: {
			className: "text-right whitespace-nowrap",
			headerClassName: "text-right",
		},
		cell: ({ row: { original: gr } }) => (
			<div>
				{formatMoney(gr.total_amount_vnd, "VND")}
				{gr.currency !== "VND" && (
					<div className="text-xs text-muted-foreground">
						{formatMoney(gr.goods_amount, gr.currency)}
					</div>
				)}
			</div>
		),
	}),
	col.accessor("status", {
		header: "Trạng thái",
		enableSorting: true,
		cell: ({ getValue }) => (
			<StatusBadge status={getValue()} map={stockDocStatusMap} />
		),
	}),
]);

function GoodsReceiptsPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const canViewVendors = usePermission("VENDOR_VIEW");
	const list = useQuery(grListQueryOptions(search));

	const { setSearch, setFilter } = listSearchSetters<Search>(navigate);
	const filtered =
		search.q ||
		search.status ||
		search.source_type ||
		search.vendor_id ||
		search.po_id ||
		search.item_id ||
		search.date_from ||
		search.date_to;

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Nhập kho"
				description="Phiếu nhận hàng theo phiếu mua hàng hoặc mua trực tiếp. Ghi sổ tạo lô và tăng tồn kho."
				actions={
					<Can perm="GOODS_RECEIPT_CREATE">
						<Link to="/goods-receipts/new" className={buttonVariants()}>
							<PlusIcon />
							Tạo phiếu nhập
						</Link>
					</Can>
				}
			/>

			<div className="flex flex-wrap items-center gap-2">
				<SearchInput
					className="w-full sm:w-72"
					value={search.q}
					onChange={(q) => setFilter({ q })}
					placeholder="Tìm số phiếu, hoá đơn, NCC..."
				/>
				<FilterSelect
					value={search.status}
					onChange={(status) => setFilter({ status })}
					options={stockDocStatusOptions}
					allLabel="Tất cả trạng thái"
				/>
				<FilterSelect
					value={search.source_type}
					onChange={(source_type) => setFilter({ source_type })}
					options={grSourceOptions}
					allLabel="Mọi loại phiếu"
					className="w-52"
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
					label="Ngày nhận"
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
				getRowId={(gr) => gr.id}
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
				rowLink={(gr) => ({
					to: "/goods-receipts/$grId",
					params: { grId: gr.id },
				})}
				rowActions={(gr) => [copyAction("số phiếu", gr.gr_number)]}
				emptyMessage={
					filtered
						? "Không có phiếu nhập nào khớp bộ lọc"
						: "Chưa có phiếu nhập kho nào"
				}
			/>
		</div>
	);
}
