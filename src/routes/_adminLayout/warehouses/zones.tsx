import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import * as z from "zod";
import type { Zone } from "#/api/warehouse-api";
import {
	DataTable,
	type DataTableColumn,
} from "#/components/common/data-table";
import { FilterSelect } from "#/components/common/filter-select";
import { SearchInput } from "#/components/common/search-input";
import { ActiveBadge } from "#/components/common/status-badge";
import { Button } from "#/components/ui/button";
import { Can } from "#/features/auth/permissions";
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
	listSearchSchema,
	toActiveFilter,
} from "#/lib/list-search";

const searchSchema = listSearchSchema.extend({
	active: activeSearchSchema,
	location_id: z.uuid().optional().catch(undefined),
	zone_type: z
		.enum([
			"RAW_MATERIAL",
			"PACKAGING",
			"FINISHED_GOOD",
			"SEMI_FINISHED",
			"SOLVENT",
		])
		.optional()
		.catch(undefined),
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

const columns: DataTableColumn<Zone>[] = [
	{
		id: "code",
		header: "Mã",
		sortKey: "code",
		className: "font-mono text-xs",
		cell: (x) => x.code,
	},
	{ id: "name", header: "Tên khu vực", sortKey: "name", cell: (x) => x.name },
	{
		id: "location",
		header: "Kho",
		sortKey: "location_code",
		cell: (x) => (
			<span title={x.location.name}>
				<span className="font-mono text-xs">{x.location.code}</span>
			</span>
		),
	},
	{
		id: "zone_type",
		header: "Loại",
		sortKey: "zone_type",
		cell: (x) => zoneTypeLabels[x.zone_type],
	},
	{
		id: "bin_count",
		header: "Vị trí",
		sortKey: "bin_count",
		cell: (x) => (
			<Link
				to="/warehouses/bins"
				search={{ zone_id: x.id }}
				className="hover:underline"
				onClick={(e) => e.stopPropagation()}
			>
				{x.bin_count} vị trí
			</Link>
		),
	},
	{
		id: "status",
		header: "Trạng thái",
		cell: (x) => <ActiveBadge active={x.is_active} usable={x.is_usable} />,
	},
];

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

	const setSearch = (patch: Partial<Search>) =>
		navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true });
	const setFilter = (patch: Partial<Search>) =>
		setSearch({ ...patch, page: undefined });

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
