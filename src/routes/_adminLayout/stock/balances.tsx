import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import * as z from "zod";
import globalServices from "#/api/global";
import type { Balance, BalanceListQuery } from "#/api/stock-api";
import {
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { DatePicker } from "#/components/common/date-pickers";
import { ExportButton } from "#/components/common/export-button";
import { FilterSelect } from "#/components/common/filter-select";
import { PageHeader } from "#/components/common/page-header";
import { SearchInput } from "#/components/common/search-input";
import { StatusBadge } from "#/components/common/status-badge";
import { Checkbox } from "#/components/ui/checkbox";
import { Label } from "#/components/ui/label";
import { requirePermission } from "#/features/auth/guards";
import { ItemFilter } from "#/features/items/components/item-filter";
import { ITEM_TYPES, itemTypeOptions } from "#/features/items/constants";
import { LotFilter } from "#/features/lots/components/lot-filter";
import {
	BinCell,
	ItemCell,
	LotLink,
} from "#/features/stock-docs/components/line-cells";
import {
	LOT_STATUSES,
	lotStatusOptions,
} from "#/features/stock-docs/constants";
import { BalanceActions } from "#/features/stock-reports/components/balance-actions";
import { numberCell } from "#/features/stock-reports/components/stock-card-table";
import { balancesQueryOptions } from "#/features/stock-reports/queries";
import {
	BinFilter,
	LocationFilter,
	ZoneFilter,
} from "#/features/warehouse/components/warehouse-filters";
import { binTypeMap, binTypeOptions } from "#/features/warehouse/constants";
import {
	formatDate,
	formatMoney,
	formatNumber,
	formatUnitCost,
} from "#/lib/format";
import {
	enumSearch,
	idSearchSchema,
	listSearchSchema,
	listSearchSetters,
} from "#/lib/list-search";
import { sameDecimal } from "#/lib/master-data";
import { formatPartialDate } from "#/lib/partial-date";
import { cn } from "#/lib/utils";

const searchSchema = listSearchSchema.extend({
	item_id: idSearchSchema,
	lot_id: idSearchSchema,
	location_id: idSearchSchema,
	zone_id: idSearchSchema,
	storage_bin_id: idSearchSchema,
	item_type: enumSearch(ITEM_TYPES),
	lot_status: enumSearch(LOT_STATUSES),
	bin_type: z
		.enum(["TEMPORARY", "PRESERVATION", "DISPOSAL", "RETURNS"])
		.optional()
		.catch(undefined),
	expires_before: z.iso.date().optional().catch(undefined),
	include_zero: z.literal(true).optional().catch(undefined),
});
type Search = z.infer<typeof searchSchema>;

const toQuery = (search: Search): BalanceListQuery => search;

export const Route = createFileRoute("/_adminLayout/stock/balances")({
	validateSearch: searchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchQuery(balancesQueryOptions(toQuery(deps)));
	},
	component: BalancesPage,
});

const col = createDataTableColumns<Balance>();
const columns = col.columns([
	col.accessor((b) => b.item.code, {
		id: "item_code",
		header: "Hàng hoá",
		enableSorting: true,
		cell: ({ row: { original: b } }) => <ItemCell item={b.item} />,
	}),
	col.accessor((b) => b.lot.lot_code, {
		id: "lot_code",
		header: "Lô",
		enableSorting: true,
		cell: ({ row: { original: b } }) => (
			<LotLink lot={b.lot} status={b.lot.status} />
		),
	}),
	col.accessor((b) => b.lot.expiry_date, {
		id: "expiry_date",
		header: "Hạn dùng",
		enableSorting: true,
		meta: { className: "whitespace-nowrap" },
		cell: ({ row: { original: b } }) => (
			<span className={cn(b.lot.is_expired && "font-medium text-destructive")}>
				{formatPartialDate(b.lot.expiry_date)}
			</span>
		),
	}),
	col.accessor((b) => b.lot.received_at, {
		id: "received_at",
		header: "Ngày nhận",
		enableSorting: true,
		meta: { className: "whitespace-nowrap text-muted-foreground" },
		cell: ({ getValue }) => formatDate(getValue()),
	}),
	col.accessor((b) => b.bin.code, {
		id: "bin_code",
		header: "Vị trí",
		enableSorting: true,
		cell: ({ row: { original: b } }) => (
			<div className="flex flex-col items-start gap-1">
				<BinCell bin={b.bin} />
				<StatusBadge status={b.bin.bin_type} map={binTypeMap} />
			</div>
		),
	}),
	col.accessor("qty_base", {
		header: "Tồn",
		enableSorting: true,
		sortDescFirst: true,
		meta: numberCell,
		cell: ({ row: { original: b } }) => (
			<span className="font-medium">
				{formatNumber(b.qty_base)} {b.item.base_uom_code}
			</span>
		),
	}),
	col.accessor("reserved_qty_base", {
		header: "Đang giữ",
		meta: numberCell,
		cell: ({ getValue }) =>
			sameDecimal(getValue(), "0") ? (
				<span className="text-muted-foreground">—</span>
			) : (
				formatNumber(getValue())
			),
	}),
	col.accessor("available_qty_base", {
		header: "Khả dụng",
		meta: numberCell,
		cell: ({ getValue }) => formatNumber(getValue()),
	}),
	col.accessor("unit_cost_vnd", {
		header: "Đơn giá vốn",
		meta: numberCell,
		cell: ({ getValue }) => formatUnitCost(getValue()),
	}),
	col.accessor("value_vnd", {
		header: "Giá trị",
		meta: numberCell,
		cell: ({ getValue }) => formatMoney(getValue(), "VND"),
	}),
	col.display({
		id: "actions",
		meta: { className: "w-10" },
		cell: ({ row: { original: b } }) => <BalanceActions balance={b} />,
	}),
]);

function BalancesPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const list = useQuery(balancesQueryOptions(toQuery(search)));

	const { setSearch, setFilter } = listSearchSetters<Search>(navigate);

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Tồn kho"
				description="Tồn theo lô × vị trí, mặc định xếp theo FEFO (hàng → hạn dùng → ngày nhận). Số lượng theo đơn vị cơ sở của hàng."
				actions={
					<ExportButton
						fetchFile={() =>
							globalServices.stock.exportBalances(toQuery(search))
						}
					/>
				}
			/>

			<div className="flex flex-wrap items-center gap-2">
				<SearchInput
					className="w-full sm:w-72"
					value={search.q}
					onChange={(q) => setFilter({ q })}
					placeholder="Tìm hàng, mã lô, lô NCC..."
				/>
				<ItemFilter
					value={search.item_id}
					onChange={(item_id) => setFilter({ item_id, lot_id: undefined })}
				/>
				<LotFilter
					value={search.lot_id}
					itemId={search.item_id}
					onChange={(lot_id) => setFilter({ lot_id })}
				/>
				<FilterSelect
					value={search.item_type}
					onChange={(item_type) => setFilter({ item_type })}
					options={itemTypeOptions}
					allLabel="Mọi loại hàng"
				/>
				<FilterSelect
					value={search.lot_status}
					onChange={(lot_status) => setFilter({ lot_status })}
					options={lotStatusOptions}
					allLabel="Mọi trạng thái QC"
				/>
			</div>
			<div className="flex flex-wrap items-center gap-2">
				<LocationFilter
					value={search.location_id}
					onChange={(location_id) =>
						setFilter({
							location_id,
							zone_id: undefined,
							storage_bin_id: undefined,
						})
					}
				/>
				<ZoneFilter
					value={search.zone_id}
					locationId={search.location_id}
					onChange={(zone_id) =>
						setFilter({ zone_id, storage_bin_id: undefined })
					}
				/>
				<BinFilter
					value={search.storage_bin_id}
					locationId={search.location_id}
					zoneId={search.zone_id}
					onChange={(storage_bin_id) => setFilter({ storage_bin_id })}
				/>
				<FilterSelect
					value={search.bin_type}
					onChange={(bin_type) => setFilter({ bin_type })}
					options={binTypeOptions}
					allLabel="Mọi loại vị trí"
				/>
				<DatePicker
					aria-label="Hạn dùng trước ngày"
					className="w-full sm:w-52"
					placeholder="HSD trước ngày..."
					value={search.expires_before ?? ""}
					onChange={(v) => setFilter({ expires_before: v || undefined })}
					clearable
				/>
				<Label className="flex items-center gap-2 text-sm font-normal">
					<Checkbox
						checked={!!search.include_zero}
						onCheckedChange={(checked) =>
							setFilter({ include_zero: checked ? true : undefined })
						}
					/>
					Gồm dòng tồn 0
				</Label>
			</div>

			<DataTable
				mobileCards
				columns={columns}
				data={list.data?.items}
				getRowId={(b) => `${b.lot.id}:${b.bin.id}`}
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
				rowLink={(b) => ({ to: "/lots/$lotId", params: { lotId: b.lot.id } })}
				emptyMessage="Không có dòng tồn nào khớp bộ lọc"
			/>
		</div>
	);
}
