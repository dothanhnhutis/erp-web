import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import * as z from "zod";
import type { Uom } from "#/api/uom-api";
import {
	DataTable,
	type DataTableColumn,
} from "#/components/common/data-table";
import { FilterSelect } from "#/components/common/filter-select";
import { PageHeader } from "#/components/common/page-header";
import { SearchInput } from "#/components/common/search-input";
import { ActiveBadge } from "#/components/common/status-badge";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { requirePermission } from "#/features/auth/guards";
import { Can } from "#/features/auth/permissions";
import {
	dimensionAnchor,
	dimensionLabels,
	dimensionOptions,
} from "#/features/items/constants";
import { UomDialog } from "#/features/uoms/components/uom-dialog";
import { uomsListQueryOptions } from "#/features/uoms/queries";
import { useDialogState } from "#/hooks/use-dialog-state";
import { formatNumber } from "#/lib/format";
import {
	activeFilterOptions,
	activeSearchSchema,
	listSearchSchema,
	toActiveFilter,
} from "#/lib/list-search";

const searchSchema = listSearchSchema.extend({
	active: activeSearchSchema,
	dimension: z
		.enum(["MASS", "VOLUME", "LENGTH", "COUNT", "PACK"])
		.optional()
		.catch(undefined),
});
type Search = z.infer<typeof searchSchema>;

const toQuery = ({ active, ...search }: Search) => ({
	...search,
	is_active: toActiveFilter(active),
});

export const Route = createFileRoute("/_adminLayout/uoms/")({
	validateSearch: searchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "ITEM_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchQuery(uomsListQueryOptions(toQuery(deps)));
	},
	component: UomsPage,
});

const columns: DataTableColumn<Uom>[] = [
	{
		id: "code",
		header: "Mã",
		sortKey: "code",
		className: "font-mono text-xs",
		cell: (u) => u.code,
	},
	{
		id: "name",
		header: "Tên",
		sortKey: "name",
		cell: (u) => (
			<span className="flex items-center gap-2">
				{u.name}
				{u.is_system && <Badge variant="outline">Chuẩn</Badge>}
			</span>
		),
	},
	{
		id: "dimension",
		header: "Nhóm",
		sortKey: "dimension",
		cell: (u) => dimensionLabels[u.dimension],
	},
	{
		id: "ratio",
		header: "Tỉ lệ",
		className: "text-muted-foreground",
		cell: (u) =>
			u.ratio_to_anchor
				? `1 ${u.code} = ${formatNumber(u.ratio_to_anchor)} ${dimensionAnchor[u.dimension]}`
				: "Theo từng hàng hoá",
	},
	{
		id: "status",
		header: "Trạng thái",
		cell: (u) => <ActiveBadge active={u.is_active} />,
	},
];

function UomsPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const dialog = useDialogState<Uom>();
	const list = useQuery(uomsListQueryOptions(toQuery(search)));

	const setSearch = (patch: Partial<Search>) =>
		navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true });
	const setFilter = (patch: Partial<Search>) =>
		setSearch({ ...patch, page: undefined });

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Đơn vị tính"
				description="Đơn vị cùng nhóm (khối lượng, thể tích...) tự quy đổi theo tỉ lệ. Đơn vị bao bì khai báo quy đổi theo từng hàng hoá."
				actions={
					<Can perm="ITEM_CREATE">
						<Button onClick={dialog.openCreate}>
							<PlusIcon />
							Thêm đơn vị
						</Button>
					</Can>
				}
			/>

			<div className="flex flex-wrap items-center gap-2">
				<SearchInput
					className="w-full sm:w-72"
					value={search.q}
					onChange={(q) => setFilter({ q })}
					placeholder="Tìm theo mã hoặc tên..."
				/>
				<FilterSelect
					value={search.dimension}
					onChange={(dimension) => setFilter({ dimension })}
					options={dimensionOptions}
					allLabel="Tất cả nhóm"
				/>
				<FilterSelect
					value={search.active}
					onChange={(active) => setFilter({ active })}
					options={activeFilterOptions}
					allLabel="Tất cả trạng thái"
				/>
			</div>

			<DataTable
				columns={columns}
				data={list.data?.items}
				getRowId={(u) => u.id}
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
					search.q || search.dimension || search.active
						? "Không có đơn vị nào khớp bộ lọc"
						: "Chưa có đơn vị tính nào"
				}
			/>

			<UomDialog
				key={dialog.key}
				open={dialog.open}
				onOpenChange={dialog.onOpenChange}
				uom={dialog.target ?? undefined}
			/>
		</div>
	);
}
