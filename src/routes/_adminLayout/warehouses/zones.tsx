import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import * as z from "zod";
import type { Zone } from "#/api/warehouse-api";
import {
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { FilterSelect } from "#/components/common/filter-select";
import { SearchInput } from "#/components/common/search-input";
import { ActiveBadge } from "#/components/common/status-badge";
import { Button } from "#/components/ui/button";
import { Can } from "#/features/auth/permissions";
import { ITEM_TYPES } from "#/features/items/constants";
import { LocationFilter } from "#/features/warehouse/components/warehouse-filters";
import { ZoneDialog } from "#/features/warehouse/components/zone-dialog";
import {
	zoneTypeLabels,
	zoneTypeOptions,
} from "#/features/warehouse/constants";
import {
	locationQueryOptions,
	zonesListQueryOptions,
} from "#/features/warehouse/queries";
import { useDialogState } from "#/hooks/use-dialog-state";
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
	location_id: z.uuid().optional().catch(undefined),
	zone_type: enumSearch(ITEM_TYPES),
});
type Search = z.infer<typeof searchSchema>;

const toQuery = ({ active, ...search }: Search) => ({
	...search,
	is_active: toActiveFilter(active),
});

export const Route = createFileRoute("/_adminLayout/warehouses/zones")({
	validateSearch: searchSchema,
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchQuery(
			zonesListQueryOptions(toQuery(deps)),
		);
	},
	component: ZonesPage,
});

const col = createDataTableColumns<Zone>();
const columns = col.columns([
	col.accessor("code", {
		enableSorting: true,
		meta: { className: "font-mono text-xs" },
		header: "Mã",
		cell: ({ row: { original: x } }) => x.code,
	}),
	col.accessor("name", {
		enableSorting: true,
		header: "Tên khu vực",
		cell: ({ row: { original: x } }) => x.name,
	}),
	col.accessor((zone) => zone.location.code, {
		id: "location_code",
		enableSorting: true,
		header: "Kho",
		cell: ({ row: { original: x } }) => (
			<span title={x.location.name}>
				<span className="font-mono text-xs">{x.location.code}</span>
			</span>
		),
	}),
	col.accessor("zone_type", {
		enableSorting: true,
		header: "Loại",
		cell: ({ row: { original: x } }) => zoneTypeLabels[x.zone_type],
	}),
	col.accessor("bin_count", {
		enableSorting: true,
		header: "Vị trí",
		cell: ({ row: { original: x } }) => (
			<Link
				to="/warehouses/bins"
				search={{ zone_id: x.id }}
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
		cell: ({ row: { original: x } }) => (
			<ActiveBadge active={x.is_active} usable={x.is_usable} />
		),
	}),
]);

function ZonesPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const dialog = useDialogState<Zone>();
	const list = useQuery(zonesListQueryOptions(toQuery(search)));
	// Kho đang lọc → chọn sẵn khi thêm khu vực
	const location = useQuery({
		...locationQueryOptions(search.location_id ?? ""),
		enabled: !!search.location_id,
	});

	const { setSearch, setFilter } = listSearchSetters<Search>(navigate);

	const filtered =
		search.q || search.active || search.location_id || search.zone_type;

	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-center gap-2">
				<SearchInput
					className="w-full sm:w-64"
					value={search.q}
					onChange={(q) => setFilter({ q })}
					placeholder="Tìm theo mã hoặc tên..."
				/>
				<LocationFilter
					value={search.location_id}
					onChange={(location_id) => setFilter({ location_id })}
				/>
				<FilterSelect
					value={search.zone_type}
					onChange={(zone_type) => setFilter({ zone_type })}
					options={zoneTypeOptions}
					allLabel="Tất cả loại"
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
						Thêm khu vực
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
					filtered ? "Không có khu vực nào khớp bộ lọc" : "Chưa có khu vực nào"
				}
			/>

			<ZoneDialog
				key={dialog.key}
				open={dialog.open}
				onOpenChange={dialog.onOpenChange}
				zone={dialog.target ?? undefined}
				defaultLocation={location.data?.is_usable ? location.data : null}
			/>
		</div>
	);
}
