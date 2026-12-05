import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import type { RowSelectionState } from "@tanstack/react-table";
import { PlusIcon } from "lucide-react";
import { useState } from "react";
import * as z from "zod";
import type { Bin } from "#/api/warehouse-api";
import {
	createDataTableColumns,
	DataTable,
	selectionColumn,
} from "#/components/common/data-table";
import { FilterSelect } from "#/components/common/filter-select";
import { SearchInput } from "#/components/common/search-input";
import { ActiveBadge, StatusBadge } from "#/components/common/status-badge";
import { Button } from "#/components/ui/button";
import { Can } from "#/features/auth/permissions";
import { PrintBinsButton } from "#/features/labels/components/print-buttons";
import { BinDialog } from "#/features/warehouse/components/bin-dialog";
import {
	LocationFilter,
	ZoneFilter,
} from "#/features/warehouse/components/warehouse-filters";
import { binTypeMap, binTypeOptions } from "#/features/warehouse/constants";
import {
	binsListQueryOptions,
	zoneQueryOptions,
} from "#/features/warehouse/queries";
import { useDialogState } from "#/hooks/use-dialog-state";
import {
	activeFilterOptions,
	activeSearchSchema,
	listSearchSchema,
	listSearchSetters,
	toActiveFilter,
} from "#/lib/list-search";

const searchSchema = listSearchSchema.extend({
	active: activeSearchSchema,
	location_id: z.uuid().optional().catch(undefined),
	zone_id: z.uuid().optional().catch(undefined),
	bin_type: z
		.enum(["TEMPORARY", "PRESERVATION", "DISPOSAL", "RETURNS"])
		.optional()
		.catch(undefined),
});
type Search = z.infer<typeof searchSchema>;

const toQuery = ({ active, ...search }: Search) => ({
	...search,
	is_active: toActiveFilter(active),
});

export const Route = createFileRoute("/_adminLayout/warehouses/bins")({
	validateSearch: searchSchema,
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchQuery(binsListQueryOptions(toQuery(deps)));
	},
	component: BinsPage,
});

const col = createDataTableColumns<Bin>();
const columns = [
	selectionColumn<Bin>(),
	...col.columns([
		col.accessor("code", {
			enableSorting: true,
			meta: { className: "font-mono text-xs" },
			header: "Mã",
			cell: ({ row: { original: x } }) => x.code,
		}),
		col.accessor("name", {
			enableSorting: true,
			header: "Tên vị trí",
			cell: ({ row: { original: x } }) => x.name,
		}),
		col.accessor((bin) => bin.location.code, {
			id: "location_code",
			enableSorting: true,
			header: "Kho / Khu vực",
			cell: ({ row: { original: x } }) => (
				<span
					className="font-mono text-xs"
					title={`${x.location.name} / ${x.zone.name}`}
				>
					{x.location.code} / {x.zone.code}
				</span>
			),
		}),
		col.accessor("bin_type", {
			enableSorting: true,
			header: "Loại",
			cell: ({ row: { original: x } }) => (
				<StatusBadge status={x.bin_type} map={binTypeMap} />
			),
		}),
		col.display({
			id: "status",
			header: "Trạng thái",
			cell: ({ row: { original: x } }) => (
				<ActiveBadge active={x.is_active} usable={x.is_usable} />
			),
		}),
	]),
];

function BinsPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const dialog = useDialogState<Bin>();
	const list = useQuery(binsListQueryOptions(toQuery(search)));
	const [selection, setSelection] = useState<RowSelectionState>({});
	const selectedIds = Object.keys(selection).filter((id) => selection[id]);
	const zone = useQuery({
		...zoneQueryOptions(search.zone_id ?? ""),
		enabled: !!search.zone_id,
	});

	const { setSearch, setFilter: applyFilter } =
		listSearchSetters<Search>(navigate);
	// Đổi bộ lọc → bỏ các dòng đang chọn
	const setFilter = (patch: Partial<Search>) => {
		setSelection({});
		applyFilter(patch);
	};

	const filtered =
		search.q ||
		search.active ||
		search.location_id ||
		search.zone_id ||
		search.bin_type;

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
					// Đổi kho → bỏ lọc khu vực (có thể không thuộc kho mới)
					onChange={(location_id) =>
						setFilter({ location_id, zone_id: undefined })
					}
				/>
				<ZoneFilter
					value={search.zone_id}
					onChange={(zone_id) => setFilter({ zone_id })}
					locationId={search.location_id}
				/>
				<FilterSelect
					value={search.bin_type}
					onChange={(bin_type) => setFilter({ bin_type })}
					options={binTypeOptions}
					allLabel="Tất cả loại"
				/>
				<FilterSelect
					value={search.active}
					onChange={(active) => setFilter({ active })}
					options={activeFilterOptions}
					allLabel="Tất cả trạng thái"
				/>
				<div className="ml-auto flex flex-wrap gap-2">
					<PrintBinsButton
						binIds={selectedIds}
						label={
							selectedIds.length > 0
								? `In nhãn vị trí (${selectedIds.length})`
								: "In nhãn vị trí"
						}
					/>
					<Can perm="WAREHOUSE_CREATE">
						<Button onClick={dialog.openCreate}>
							<PlusIcon />
							Thêm vị trí
						</Button>
					</Can>
				</div>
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
				rowSelection={selection}
				onRowSelectionChange={setSelection}
				enableRowSelection
				onRowClick={dialog.openEdit}
				emptyMessage={
					filtered ? "Không có vị trí nào khớp bộ lọc" : "Chưa có vị trí nào"
				}
			/>

			<BinDialog
				key={dialog.key}
				open={dialog.open}
				onOpenChange={dialog.onOpenChange}
				bin={dialog.target ?? undefined}
				defaultZone={zone.data?.is_usable ? zone.data : null}
				locationId={search.location_id}
			/>
		</div>
	);
}
