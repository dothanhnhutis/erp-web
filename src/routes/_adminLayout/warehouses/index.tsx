import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import type * as z from "zod";
import type { Location } from "#/api/warehouse-api";
import {
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { FilterSelect } from "#/components/common/filter-select";
import { SearchInput } from "#/components/common/search-input";
import { ActiveBadge } from "#/components/common/status-badge";
import { Button } from "#/components/ui/button";
import { Can } from "#/features/auth/permissions";
import { LocationDialog } from "#/features/warehouse/components/location-dialog";
import { locationsListQueryOptions } from "#/features/warehouse/queries";
import { useDialogState } from "#/hooks/use-dialog-state";
import {
	activeFilterOptions,
	activeSearchSchema,
	listSearchSchema,
	listSearchSetters,
	toActiveFilter,
} from "#/lib/list-search";

const searchSchema = listSearchSchema.extend({ active: activeSearchSchema });
type Search = z.infer<typeof searchSchema>;

const toQuery = ({ active, ...search }: Search) => ({
	...search,
	is_active: toActiveFilter(active),
});

export const Route = createFileRoute("/_adminLayout/warehouses/")({
	validateSearch: searchSchema,
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchQuery(
			locationsListQueryOptions(toQuery(deps)),
		);
	},
	component: LocationsPage,
});

const col = createDataTableColumns<Location>();
const columns = col.columns([
	col.accessor("code", {
		enableSorting: true,
		meta: { className: "font-mono text-xs" },
		header: "Mã",
		cell: ({ row: { original: x } }) => x.code,
	}),
	col.accessor("name", {
		enableSorting: true,
		header: "Tên kho",
		cell: ({ row: { original: x } }) => x.name,
	}),
	col.display({
		id: "address",
		meta: { className: "max-w-64 truncate text-muted-foreground" },
		header: "Địa chỉ",
		cell: ({ row: { original: x } }) => x.address ?? "—",
	}),
	col.accessor("zone_count", {
		enableSorting: true,
		header: "Khu vực",
		cell: ({ row: { original: x } }) => (
			<Link
				to="/warehouses/zones"
				search={{ location_id: x.id }}
				className="hover:underline"
				onClick={(e) => e.stopPropagation()}
			>
				{x.zone_count} khu vực
			</Link>
		),
	}),
	col.display({
		id: "bin_count",
		header: "Vị trí",
		cell: ({ row: { original: x } }) => (
			<Link
				to="/warehouses/bins"
				search={{ location_id: x.id }}
				className="hover:underline"
				onClick={(e) => e.stopPropagation()}
			>
				{x.bin_count} vị trí
			</Link>
		),
	}),
	col.display({
		id: "status",
		header: "Trạng thái",
		cell: ({ row: { original: x } }) => <ActiveBadge active={x.is_active} />,
	}),
]);

function LocationsPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const dialog = useDialogState<Location>();
	const list = useQuery(locationsListQueryOptions(toQuery(search)));

	const { setSearch, setFilter } = listSearchSetters<Search>(navigate);

	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-center gap-2">
				<SearchInput
					className="w-full sm:w-72"
					value={search.q}
					onChange={(q) => setFilter({ q })}
					placeholder="Tìm theo mã hoặc tên kho..."
				/>
				<FilterSelect
					value={search.active}
					onChange={(active) => setFilter({ active })}
					options={activeFilterOptions}
					allLabel="Tất cả trạng thái"
				/>
				<Can perm="WAREHOUSE_CREATE">
					<Button className="ml-auto" onClick={dialog.openCreate}>
						<PlusIcon />
						Thêm kho
					</Button>
				</Can>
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
				onRowClick={dialog.openEdit}
				emptyMessage={
					search.q || search.active
						? "Không có kho nào khớp bộ lọc"
						: "Chưa có kho nào"
				}
			/>

			<LocationDialog
				key={dialog.key}
				open={dialog.open}
				onOpenChange={dialog.onOpenChange}
				location={dialog.target ?? undefined}
			/>
		</div>
	);
}
