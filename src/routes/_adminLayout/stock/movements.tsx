import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import * as z from "zod";
import globalServices from "#/api/global";
import type { Movement } from "#/api/stock-types";
import {
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { DateRangeFilter } from "#/components/common/date-range-filter";
import { ExportButton } from "#/components/common/export-button";
import { FilterSelect } from "#/components/common/filter-select";
import { PageHeader } from "#/components/common/page-header";
import { StatusBadge } from "#/components/common/status-badge";
import { requirePermission } from "#/features/auth/guards";
import { ItemFilter } from "#/features/items/components/item-filter";
import { LotFilter } from "#/features/lots/components/lot-filter";
import { DocLink } from "#/features/stock-docs/components/doc-link";
import {
	BinCell,
	DeltaQty,
	ItemCell,
	LotLink,
} from "#/features/stock-docs/components/line-cells";
import { numberCell } from "#/features/stock-reports/components/stock-card-table";
import {
	MOVEMENT_TYPES,
	movementTypeMap,
	movementTypeOptions,
} from "#/features/stock-reports/constants";
import { movementsQueryOptions } from "#/features/stock-reports/queries";
import {
	BinFilter,
	LocationFilter,
} from "#/features/warehouse/components/warehouse-filters";
import { formatDateTime, formatMoney, formatUnitCost } from "#/lib/format";
import { idSearchSchema, listSearchSetters } from "#/lib/list-search";
import { sameDecimal } from "#/lib/master-data";

const dateSchema = z.iso.date().optional().catch(undefined);
const searchSchema = z.object({
	page: z.number().int().min(1).max(10_000).optional().catch(undefined),
	page_size: z.number().int().min(1).max(100).optional().catch(undefined),
	item_id: idSearchSchema,
	lot_id: idSearchSchema,
	location_id: idSearchSchema,
	storage_bin_id: idSearchSchema,
	movement_type: z.enum(MOVEMENT_TYPES).optional().catch(undefined),
	from: dateSchema,
	to: dateSchema,
});
type Search = z.infer<typeof searchSchema>;

export const Route = createFileRoute("/_adminLayout/stock/movements")({
	validateSearch: searchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchQuery(movementsQueryOptions(deps));
	},
	component: MovementsPage,
});

const col = createDataTableColumns<Movement>();
const columns = col.columns([
	col.accessor("movement_at", {
		header: "Thời điểm",
		meta: { className: "whitespace-nowrap" },
		cell: ({ getValue }) => formatDateTime(getValue()),
	}),
	col.display({
		id: "type",
		header: "Nghiệp vụ",
		cell: ({ row: { original: m } }) => (
			<div className="flex flex-col items-start gap-1">
				<StatusBadge status={m.movement_type} map={movementTypeMap} />
				{m.reverses_movement_id && (
					<span className="text-xs text-muted-foreground">Bút toán đảo</span>
				)}
			</div>
		),
	}),
	col.display({
		id: "document",
		header: "Chứng từ",
		meta: { className: "text-xs whitespace-nowrap" },
		cell: ({ row: { original: m } }) => <DocLink doc={m.document} />,
	}),
	col.display({
		id: "item",
		header: "Hàng hoá",
		cell: ({ row: { original: m } }) => (
			<ItemCell item={m.item} notes={m.notes} />
		),
	}),
	col.display({
		id: "lot",
		header: "Lô",
		cell: ({ row: { original: m } }) => (
			<LotLink lot={m.lot} status={m.lot.status} />
		),
	}),
	col.display({
		id: "bin",
		header: "Vị trí",
		cell: ({ row: { original: m } }) => <BinCell bin={m.bin} />,
	}),
	col.accessor("qty_base", {
		header: "Số lượng",
		meta: numberCell,
		cell: ({ row: { original: m } }) =>
			sameDecimal(m.qty_base, "0") ? (
				<span className="text-muted-foreground">—</span>
			) : (
				<DeltaQty delta={m.qty_base} uom={m.item.base_uom_code} />
			),
	}),
	col.accessor("unit_cost_vnd", {
		header: "Đơn giá vốn",
		meta: numberCell,
		cell: ({ row: { original: m } }) =>
			sameDecimal(m.qty_base, "0") ? "—" : formatUnitCost(m.unit_cost_vnd),
	}),
	col.accessor("value_vnd", {
		header: "Giá trị",
		meta: numberCell,
		cell: ({ getValue }) => formatMoney(getValue(), "VND"),
	}),
	col.display({
		id: "by",
		header: "Người ghi",
		meta: { className: "text-xs text-muted-foreground whitespace-nowrap" },
		cell: ({ row: { original: m } }) =>
			m.created_by.username ?? m.created_by.email,
	}),
]);

function MovementsPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const list = useQuery(movementsQueryOptions(search));

	const { setSearch, setFilter } = listSearchSetters<Search>(navigate);

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Sổ kho"
				description="Mọi bút toán nhập / xuất / chuyển / điều chỉnh đã ghi sổ, mới nhất trước. Huỷ chứng từ sinh bút toán đảo. Số lượng theo đơn vị cơ sở, giá trị VND."
				actions={
					<ExportButton
						fetchFile={() => globalServices.stock.exportMovements(search)}
					/>
				}
			/>

			<div className="flex flex-wrap items-center gap-2">
				<ItemFilter
					value={search.item_id}
					onChange={(item_id) => setFilter({ item_id, lot_id: undefined })}
				/>
				<LotFilter
					value={search.lot_id}
					itemId={search.item_id}
					onChange={(lot_id) => setFilter({ lot_id })}
				/>
				<LocationFilter
					value={search.location_id}
					onChange={(location_id) =>
						setFilter({ location_id, storage_bin_id: undefined })
					}
				/>
				<BinFilter
					value={search.storage_bin_id}
					locationId={search.location_id}
					onChange={(storage_bin_id) => setFilter({ storage_bin_id })}
				/>
				<FilterSelect
					value={search.movement_type}
					onChange={(movement_type) => setFilter({ movement_type })}
					options={movementTypeOptions}
					allLabel="Mọi nghiệp vụ"
				/>
				<DateRangeFilter
					from={search.from}
					to={search.to}
					onChange={({ from, to }) => setFilter({ from, to })}
				/>
			</div>

			<DataTable
				mobileCards
				columns={columns}
				data={list.data?.items}
				getRowId={(m) => m.id}
				isLoading={list.isPending}
				isFetching={list.isFetching}
				error={list.error}
				onRetry={() => list.refetch()}
				pagination={list.data?.pagination}
				onPageChange={(page) => setSearch({ page })}
				onPageSizeChange={(page_size) =>
					setSearch({ page_size, page: undefined })
				}
				emptyMessage="Không có bút toán nào khớp bộ lọc"
			/>
		</div>
	);
}
