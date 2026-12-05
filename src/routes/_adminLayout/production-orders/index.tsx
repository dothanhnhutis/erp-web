import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PackageIcon, PlusIcon } from "lucide-react";
import * as z from "zod";
import type { ProductionOrder } from "#/api/production-order-api";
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
import { Can } from "#/features/auth/permissions";
import {
	productionTypeLabels,
	productionTypeOptions,
} from "#/features/boms/constants";
import { ItemFilter } from "#/features/items/components/item-filter";
import { orderStatusMap } from "#/features/production-orders/constants";
import { productionOrderListQueryOptions } from "#/features/production-orders/queries";
import { ItemCell } from "#/features/stock-docs/components/line-cells";
import { formatDate, formatNumber } from "#/lib/format";
import {
	idSearchSchema,
	listSearchSchema,
	listSearchSetters,
} from "#/lib/list-search";

const STATUSES = [
	"DRAFT",
	"RELEASED",
	"IN_PROGRESS",
	"COMPLETED",
	"CANCELLED",
] as const;
const dateSchema = z.iso.date().optional().catch(undefined);

const searchSchema = listSearchSchema.extend({
	status: z.enum(STATUSES).optional().catch(undefined),
	production_type: z
		.enum(["COMPOUNDING", "PACKAGING"])
		.optional()
		.catch(undefined),
	item_id: idSearchSchema,
	bom_id: idSearchSchema,
	material_item_id: idSearchSchema,
	planned_from: dateSchema,
	planned_to: dateSchema,
});
type Search = z.infer<typeof searchSchema>;

export const Route = createFileRoute("/_adminLayout/production-orders/")({
	validateSearch: searchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "PRODUCTION_ORDER_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchQuery(
			productionOrderListQueryOptions(deps),
		);
	},
	component: ProductionOrdersPage,
});

const col = createDataTableColumns<ProductionOrder>();
const columns = col.columns([
	col.accessor("order_number", {
		header: "Số lệnh",
		enableSorting: true,
		sortDescFirst: true,
		cell: ({ row: { original: o } }) => (
			<div>
				<div className="font-mono text-sm">{o.order_number}</div>
				<div className="font-mono text-xs text-muted-foreground">
					Lô {o.batch_no}
				</div>
			</div>
		),
	}),
	col.display({
		id: "item",
		header: "Hàng ra",
		cell: ({ row: { original: o } }) => (
			<div>
				<ItemCell item={o.item} />
				<div className="text-xs text-muted-foreground">
					{productionTypeLabels[o.production_type]} · công thức v{o.bom_version}
				</div>
			</div>
		),
	}),
	col.display({
		id: "qty",
		header: "Lượng",
		meta: {
			className: "text-right whitespace-nowrap tabular-nums",
			headerClassName: "text-right",
		},
		cell: ({ row: { original: o } }) => (
			<div>
				{formatNumber(o.planned_qty)} {o.uom_code}
				{o.produced_qty_base && (
					<div className="text-xs text-muted-foreground">
						nhập {formatNumber(o.produced_qty_base)} {o.item.base_uom_code}
					</div>
				)}
			</div>
		),
	}),
	col.accessor("planned_start", {
		header: "Kế hoạch",
		enableSorting: true,
		sortDescFirst: true,
		meta: { className: "whitespace-nowrap" },
		cell: ({ row: { original: o } }) =>
			`${formatDate(o.planned_start)} → ${formatDate(o.planned_end)}`,
	}),
	col.accessor("status", {
		header: "Trạng thái",
		enableSorting: true,
		cell: ({ getValue }) => (
			<StatusBadge status={getValue()} map={orderStatusMap} />
		),
	}),
]);

function ProductionOrdersPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const list = useQuery(productionOrderListQueryOptions(search));

	const { setSearch, setFilter } = listSearchSetters<Search>(navigate);

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Lệnh sản xuất"
				description="Nháp → phát lệnh (chụp định mức, giữ hàng) → xuất nguyên vật liệu (đang sản xuất) → hoàn thành (nhập lô ra)."
				actions={
					<Can perm="PRODUCTION_ORDER_CREATE">
						<Link to="/production-orders/new" className={buttonVariants()}>
							<PlusIcon />
							Tạo lệnh
						</Link>
					</Can>
				}
			/>

			<Tabs
				value={search.status ?? "all"}
				onValueChange={(next) =>
					setFilter({
						status: next === "all" ? undefined : (next as Search["status"]),
					})
				}
			>
				<TabsList className={SCROLL_TABS_LIST}>
					<TabsTrigger value="all">Tất cả</TabsTrigger>
					{STATUSES.map((s) => (
						<TabsTrigger key={s} value={s}>
							{orderStatusMap[s].label}
						</TabsTrigger>
					))}
				</TabsList>
			</Tabs>

			<div className="flex flex-wrap items-center gap-2">
				<SearchInput
					className="w-full sm:w-72"
					value={search.q}
					onChange={(q) => setFilter({ q })}
					placeholder="Tìm số lệnh, số lô, hàng..."
				/>
				<ItemFilter
					value={search.item_id}
					onChange={(item_id) => setFilter({ item_id, bom_id: undefined })}
					placeholder="Hàng ra..."
				/>
				<ItemFilter
					value={search.material_item_id}
					onChange={(material_item_id) => setFilter({ material_item_id })}
					placeholder="Có dùng nguyên liệu..."
				/>
				<FilterSelect
					value={search.production_type}
					onChange={(production_type) => setFilter({ production_type })}
					options={productionTypeOptions}
					allLabel="Mọi loại SX"
				/>
				<DateRangeFilter
					label="Bắt đầu"
					from={search.planned_from}
					to={search.planned_to}
					onChange={({ from, to }) =>
						setFilter({ planned_from: from, planned_to: to })
					}
				/>
				{search.bom_id && (
					<button
						type="button"
						className="rounded-full border px-3 py-1 text-xs hover:bg-muted"
						onClick={() => setFilter({ bom_id: undefined })}
					>
						Theo một công thức ✕
					</button>
				)}
			</div>

			<DataTable
				mobileCards
				columns={columns}
				data={list.data?.items}
				getRowId={(o) => o.id}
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
				rowLink={(o) => ({
					to: "/production-orders/$orderId",
					params: { orderId: o.id },
				})}
				rowActions={(o) => [
					{
						label: "Xem vật tư",
						icon: PackageIcon,
						onSelect: () =>
							navigate({
								to: "/production-orders/$orderId",
								params: { orderId: o.id },
								search: { tab: "materials" },
							}),
					},
					copyAction("số lệnh", o.order_number),
					copyAction("số lô ra", o.batch_no),
				]}
				emptyMessage="Không có lệnh sản xuất nào khớp bộ lọc"
			/>
		</div>
	);
}
