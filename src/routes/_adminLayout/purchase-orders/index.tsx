import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import * as z from "zod";
import globalServices from "#/api/global";
import type { PurchaseOrder } from "#/api/purchase-order-api";
import {
	copyAction,
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { DateRangeFilter } from "#/components/common/date-range-filter";
import { ExportButton } from "#/components/common/export-button";
import { FilterSelect } from "#/components/common/filter-select";
import { PageHeader } from "#/components/common/page-header";
import { SearchInput } from "#/components/common/search-input";
import { StatusBadge } from "#/components/common/status-badge";
import { buttonVariants } from "#/components/ui/button";
import { requirePermission } from "#/features/auth/guards";
import { Can, usePermission } from "#/features/auth/permissions";
import {
	poStatusMap,
	poStatusOptions,
} from "#/features/purchase-orders/constants";
import { poListQueryOptions } from "#/features/purchase-orders/queries";
import { VendorFilter } from "#/features/vendors/components/vendor-filter";
import { formatDate, formatMoney } from "#/lib/format";
import { listSearchSchema, listSearchSetters } from "#/lib/list-search";

const dateSchema = z
	.string()
	.regex(/^\d{4}-\d{2}-\d{2}$/)
	.optional()
	.catch(undefined);

const searchSchema = listSearchSchema.extend({
	status: z
		.enum([
			"DRAFT",
			"CONFIRMED",
			"PARTIALLY_RECEIVED",
			"RECEIVED",
			"CLOSED",
			"CANCELLED",
		])
		.optional()
		.catch(undefined),
	vendor_id: z.uuid().optional().catch(undefined),
	order_date_from: dateSchema,
	order_date_to: dateSchema,
});
type Search = z.infer<typeof searchSchema>;

export const Route = createFileRoute("/_adminLayout/purchase-orders/")({
	validateSearch: searchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "PURCHASE_ORDER_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchQuery(poListQueryOptions(deps));
	},
	component: PurchaseOrdersPage,
});

const col = createDataTableColumns<PurchaseOrder>();
const columns = col.columns([
	col.accessor("po_number", {
		enableSorting: true,
		meta: { className: "font-mono text-sm" },
		header: "Số phiếu",
		cell: ({ row: { original: po } }) => po.po_number,
	}),
	col.accessor((po) => po.vendor.code, {
		id: "vendor_code",
		enableSorting: true,
		header: "Nhà cung cấp",
		cell: ({ row: { original: po } }) => (
			<div className="min-w-0">
				<div className="max-w-64 truncate">{po.vendor.name}</div>
				<div className="font-mono text-xs text-muted-foreground">
					{po.vendor.code}
				</div>
			</div>
		),
	}),
	col.accessor("order_date", {
		enableSorting: true,
		meta: { className: "whitespace-nowrap" },
		header: "Ngày đặt",
		cell: ({ row: { original: po } }) => formatDate(po.order_date),
	}),
	col.accessor("expected_delivery_date", {
		enableSorting: true,
		meta: { className: "whitespace-nowrap text-muted-foreground" },
		header: "Giao dự kiến",
		cell: ({ row: { original: po } }) => formatDate(po.expected_delivery_date),
	}),
	col.accessor("total_amount_vnd", {
		enableSorting: true,
		meta: {
			className: "text-right whitespace-nowrap",
			headerClassName: "text-right",
		},
		header: "Tổng tiền",
		cell: ({ row: { original: po } }) => (
			<div>
				<div className="font-medium">
					{formatMoney(po.total_amount, po.currency)}
				</div>
				{po.currency !== "VND" && (
					<div className="text-xs text-muted-foreground">
						{formatMoney(po.total_amount_vnd, "VND")}
					</div>
				)}
			</div>
		),
	}),
	col.accessor("status", {
		enableSorting: true,
		header: "Trạng thái",
		cell: ({ row: { original: po } }) => (
			<StatusBadge status={po.status} map={poStatusMap} />
		),
	}),
]);

function PurchaseOrdersPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const list = useQuery(poListQueryOptions(search));
	const canFilterVendor = usePermission("VENDOR_VIEW");

	const { setSearch, setFilter } = listSearchSetters<Search>(navigate);

	const filtered =
		search.q ||
		search.status ||
		search.vendor_id ||
		search.order_date_from ||
		search.order_date_to;

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Phiếu mua hàng"
				description="Đặt hàng nhà cung cấp: nháp → xác nhận → nhận hàng qua phiếu nhập kho."
				actions={
					<>
						<ExportButton
							fetchFile={() => globalServices.purchaseOrder.exportList(search)}
						/>
						<Can perm="PURCHASE_ORDER_CREATE">
							<Link to="/purchase-orders/new" className={buttonVariants()}>
								<PlusIcon />
								Tạo phiếu
							</Link>
						</Can>
					</>
				}
			/>

			<div className="flex flex-wrap items-center gap-2">
				<SearchInput
					className="w-full sm:w-64"
					value={search.q}
					onChange={(q) => setFilter({ q })}
					placeholder="Tìm số phiếu, mã / tên NCC..."
				/>
				<FilterSelect
					value={search.status}
					onChange={(status) => setFilter({ status })}
					options={poStatusOptions}
					allLabel="Tất cả trạng thái"
				/>
				{canFilterVendor && (
					<VendorFilter
						value={search.vendor_id}
						onChange={(vendor_id) => setFilter({ vendor_id })}
					/>
				)}
				<DateRangeFilter
					label="Ngày đặt"
					from={search.order_date_from}
					to={search.order_date_to}
					onChange={({ from, to }) =>
						setFilter({ order_date_from: from, order_date_to: to })
					}
				/>
			</div>

			<DataTable
				mobileCards
				columns={columns}
				data={list.data?.items}
				getRowId={(po) => po.id}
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
				rowLink={(po) => ({
					to: "/purchase-orders/$poId",
					params: { poId: po.id },
				})}
				rowActions={(po) => [copyAction("số phiếu", po.po_number)]}
				emptyMessage={
					filtered
						? "Không có phiếu nào khớp bộ lọc"
						: "Chưa có phiếu mua hàng nào"
				}
			/>
		</div>
	);
}
