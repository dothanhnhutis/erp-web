import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ImageIcon, PlusIcon } from "lucide-react";
import type * as z from "zod";
import type { Item } from "#/api/item-api";
import {
	copyAction,
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { FilterSelect } from "#/components/common/filter-select";
import { PageHeader } from "#/components/common/page-header";
import { SearchInput } from "#/components/common/search-input";
import { ActiveBadge, StatusBadge } from "#/components/common/status-badge";
import { Badge } from "#/components/ui/badge";
import { buttonVariants } from "#/components/ui/button";
import { requirePermission } from "#/features/auth/guards";
import { Can } from "#/features/auth/permissions";
import {
	ITEM_TYPES,
	itemTypeMap,
	itemTypeOptions,
} from "#/features/items/constants";
import { itemName, originalItemName } from "#/features/items/item-name";
import { itemsListQueryOptions } from "#/features/items/queries";
import {
	activeFilterOptions,
	activeSearchSchema,
	enumSearch,
	listSearchSchema,
	listSearchSetters,
	toActiveFilter,
} from "#/lib/list-search";

const searchSchema = listSearchSchema.extend({
	active: activeSearchSchema,
	item_type: enumSearch(ITEM_TYPES),
});
type Search = z.infer<typeof searchSchema>;

const toQuery = ({ active, ...search }: Search) => ({
	...search,
	is_active: toActiveFilter(active),
});

export const Route = createFileRoute("/_adminLayout/items/")({
	validateSearch: searchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "ITEM_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchQuery(
			itemsListQueryOptions(toQuery(deps)),
		);
	},
	component: ItemsPage,
});

const col = createDataTableColumns<Item>();
const columns = col.columns([
	col.accessor("code", {
		enableSorting: true,
		header: "Hàng hoá",
		cell: ({ row: { original: x } }) => (
			<div className="flex items-center gap-3">
				<div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted">
					{x.image ? (
						<img
							src={x.image.thumbnail_url}
							alt=""
							loading="lazy"
							className="size-full object-cover"
						/>
					) : (
						<ImageIcon className="size-4 text-muted-foreground" />
					)}
				</div>
				<div className="min-w-0">
					<div className="truncate font-medium">{itemName(x)}</div>
					<div className="truncate font-mono text-xs text-muted-foreground">
						{x.code}
						{originalItemName(x) && (
							<span className="font-sans"> · {originalItemName(x)}</span>
						)}
					</div>
				</div>
			</div>
		),
	}),
	col.accessor("item_type", {
		enableSorting: true,
		header: "Loại",
		cell: ({ row: { original: x } }) => (
			<StatusBadge status={x.item_type} map={itemTypeMap} />
		),
	}),
	col.accessor((item) => item.base_uom.code, {
		id: "base_uom_code",
		enableSorting: true,
		header: "ĐV chính",
		cell: ({ row: { original: x } }) => x.base_uom.code,
	}),
	col.display({
		id: "flags",
		header: "Quản lý",
		cell: ({ row: { original: x } }) =>
			!x.is_stock_tracked ? (
				<Badge variant="outline">Không tồn kho</Badge>
			) : (
				<div className="flex flex-wrap gap-1">
					{x.is_lot_managed && <Badge variant="outline">Theo lô</Badge>}
					{x.requires_qc && <Badge variant="outline">QC</Badge>}
				</div>
			),
	}),
	col.display({
		id: "status",
		header: "Trạng thái",
		cell: ({ row: { original: x } }) => <ActiveBadge active={x.is_active} />,
	}),
]);

function ItemsPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const list = useQuery(itemsListQueryOptions(toQuery(search)));

	const { setSearch, setFilter } = listSearchSetters<Search>(navigate);

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Hàng hoá"
				description="Nguyên liệu, bao bì, bán thành phẩm, thành phẩm và dung môi."
				actions={
					<Can perm="ITEM_CREATE">
						<Link to="/items/new" className={buttonVariants()}>
							<PlusIcon />
							Thêm hàng hoá
						</Link>
					</Can>
				}
			/>

			<div className="flex flex-wrap items-center gap-2">
				<SearchInput
					className="w-full sm:w-80"
					value={search.q}
					onChange={(q) => setFilter({ q })}
					placeholder="Tìm theo mã, tên, tên gọi khác..."
				/>
				<FilterSelect
					value={search.item_type}
					onChange={(item_type) => setFilter({ item_type })}
					options={itemTypeOptions}
					allLabel="Tất cả loại"
				/>
				<FilterSelect
					value={search.active}
					onChange={(active) => setFilter({ active })}
					options={activeFilterOptions}
					allLabel="Tất cả trạng thái"
				/>
			</div>

			<DataTable
				mobileCards
				columns={columns}
				data={list.data?.items}
				getRowId={(x) => x.id}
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
				rowLink={(x) => ({ to: "/items/$itemId", params: { itemId: x.id } })}
				rowActions={(x) => [copyAction("mã hàng", x.code)]}
				emptyMessage={
					search.q || search.item_type || search.active
						? "Không có hàng hoá nào khớp bộ lọc"
						: "Chưa có hàng hoá nào"
				}
			/>
		</div>
	);
}
