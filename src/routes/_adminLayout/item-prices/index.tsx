import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import * as z from "zod";
import globalServices from "#/api/global";
import type { ItemPrice, ItemPriceQuery } from "#/api/item-price-api";
import {
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { DateRangeFilter } from "#/components/common/date-range-filter";
import { ExportButton } from "#/components/common/export-button";
import { FilterSelect } from "#/components/common/filter-select";
import { PageHeader } from "#/components/common/page-header";
import { SearchInput } from "#/components/common/search-input";
import { StatusBadge } from "#/components/common/status-badge";
import { requirePermission } from "#/features/auth/guards";
import { usePermission } from "#/features/auth/permissions";
import {
	PointPrice,
	PointSource,
	UnitPrice,
} from "#/features/item-prices/components/price-cells";
import { VatSwitch } from "#/features/item-prices/components/vat-switch";
import { itemPriceListQueryOptions } from "#/features/item-prices/queries";
import { useWithVat } from "#/features/item-prices/vat";
import {
	ITEM_TYPES,
	itemTypeMap,
	itemTypeOptions,
} from "#/features/items/constants";
import { VendorFilter } from "#/features/vendors/components/vendor-filter";
import { formatMoney, formatNumber } from "#/lib/format";
import {
	enumSearch,
	idSearchSchema,
	listSearchSchema,
	listSearchSetters,
} from "#/lib/list-search";

const dateSchema = z.iso.date().optional().catch(undefined);
const searchSchema = listSearchSchema.extend({
	item_type: enumSearch(ITEM_TYPES),
	vendor_id: idSearchSchema,
	date_from: dateSchema,
	date_to: dateSchema,
	priced: enumSearch(["all"] as const),
});
type Search = z.infer<typeof searchSchema>;

const toQuery = ({ priced, ...search }: Search): ItemPriceQuery => ({
	...search,
	priced_only: priced === "all" ? undefined : true,
});

export const Route = createFileRoute("/_adminLayout/item-prices/")({
	validateSearch: searchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "PURCHASE_ORDER_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchQuery(
			itemPriceListQueryOptions(toQuery(deps)),
		);
	},
	component: ItemPricesPage,
});

const right = {
	className: "text-right",
	headerClassName: "text-right",
};

const pricedOptions = [{ value: "all", label: "Cả hàng chưa nhập" }] as const;

function columnsFor(withVat: boolean) {
	const col = createDataTableColumns<ItemPrice>();
	return col.columns([
		col.accessor((x) => x.item.code, {
			id: "item_code",
			enableSorting: true,
			header: "Hàng hoá",
			cell: ({ row: { original: x } }) => (
				<div className="min-w-0 max-w-72 space-y-1">
					<div className="truncate font-medium" title={x.item.name}>
						{x.item.name}
					</div>
					<div className="flex flex-wrap items-center gap-2">
						<span className="font-mono text-xs text-muted-foreground">
							{x.item.code}
						</span>
						<StatusBadge status={x.item.item_type} map={itemTypeMap} />
					</div>
				</div>
			),
		}),
		col.display({
			id: "last_price",
			enableSorting: true,
			header: "Giá nhập gần nhất",
			meta: right,
			cell: ({ row: { original: x } }) =>
				x.last ? (
					<PointPrice point={x.last} unit={x.unit} withVat={withVat} />
				) : (
					<span className="text-muted-foreground">Chưa nhập</span>
				),
		}),
		col.display({
			id: "last_purchased_at",
			enableSorting: true,
			header: "Lần nhập gần nhất",
			cell: ({ row: { original: x } }) =>
				x.last ? <PointSource point={x.last} /> : null,
		}),
		col.display({
			id: "range",
			header: "Thấp nhất – cao nhất",
			meta: right,
			cell: ({ row: { original: x } }) => {
				const range = withVat ? x.price_vnd_with_vat : x.price_vnd;
				if (!range) return <span className="text-muted-foreground">—</span>;
				return (
					<div className="space-y-0.5">
						<div>
							<UnitPrice value={range.min} unit={x.unit} />
						</div>
						<div>
							<UnitPrice value={range.max} unit={x.unit} />
						</div>
					</div>
				);
			},
		}),
		col.display({
			id: "avg",
			header: "Bình quân nhập",
			meta: right,
			cell: ({ row: { original: x } }) => {
				const range = withVat ? x.price_vnd_with_vat : x.price_vnd;
				if (!range) return <span className="text-muted-foreground">—</span>;
				return (
					<div className="space-y-0.5">
						<div className="font-medium">
							<UnitPrice value={range.avg} unit={x.unit} />
						</div>
						<div className="text-xs text-muted-foreground">
							{x.purchase_count} lần · {formatNumber(x.purchased_qty)}{" "}
							{x.unit.code}
						</div>
					</div>
				);
			},
		}),
		col.display({
			id: "stock_qty",
			enableSorting: true,
			header: "Tồn kho · giá vốn",
			meta: right,
			cell: ({ row: { original: x } }) => {
				const cost = withVat ? x.stock_cost_vnd_with_vat : x.stock_cost_vnd;
				const value = withVat ? x.stock_value_vnd_with_vat : x.stock_value_vnd;
				if (Number(x.stock_qty) === 0)
					return <span className="text-muted-foreground">Hết hàng</span>;
				return (
					<div className="space-y-0.5">
						<div className="whitespace-nowrap">
							{formatNumber(x.stock_qty)} {x.unit.code}
						</div>
						<div className="font-medium">
							<UnitPrice value={cost} unit={x.unit} />
						</div>
						<div className="text-xs text-muted-foreground">
							{formatMoney(value, "VND")}
						</div>
					</div>
				);
			},
		}),
	]);
}

function ItemPricesPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const canViewVendors = usePermission("VENDOR_VIEW");
	const [withVat] = useWithVat();
	const query = toQuery(search);
	const list = useQuery(itemPriceListQueryOptions(query));
	const { setSearch, setFilter } = listSearchSetters<Search>(navigate);
	const filtered =
		search.q ||
		search.item_type ||
		search.vendor_id ||
		search.date_from ||
		search.date_to;

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Giá hàng hoá"
				description="Giá mua và giá vốn tính theo kg với hàng theo khối lượng, theo lít với hàng theo thể tích, theo cái với hàng đếm được. Giá quy ra VND theo tỉ giá từng lần nhập."
				actions={
					<>
						<VatSwitch />
						<ExportButton
							fetchFile={() => globalServices.itemPrice.export(query)}
						/>
					</>
				}
			/>

			<div className="flex flex-wrap items-center gap-2">
				<SearchInput
					className="w-full sm:w-72"
					value={search.q}
					onChange={(q) => setFilter({ q })}
					placeholder="Tìm theo mã, tên hàng..."
				/>
				<FilterSelect
					value={search.item_type}
					onChange={(item_type) => setFilter({ item_type })}
					options={itemTypeOptions}
					allLabel="Tất cả loại"
				/>
				{canViewVendors && (
					<VendorFilter
						value={search.vendor_id}
						onChange={(vendor_id) => setFilter({ vendor_id })}
					/>
				)}
				<DateRangeFilter
					label="Ngày nhập"
					from={search.date_from}
					to={search.date_to}
					onChange={({ from, to }) =>
						setFilter({ date_from: from, date_to: to })
					}
				/>
				<FilterSelect
					value={search.priced}
					onChange={(priced) => setFilter({ priced })}
					options={pricedOptions}
					allLabel="Chỉ hàng đã nhập"
				/>
			</div>

			<DataTable
				mobileCards
				columns={columnsFor(withVat)}
				data={list.data?.items}
				getRowId={(x) => x.item.id}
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
				rowLink={(x) => ({
					to: "/items/$itemId",
					params: { itemId: x.item.id },
					search: { tab: "prices" },
				})}
				emptyMessage={
					filtered
						? "Không có hàng hoá nào khớp bộ lọc"
						: "Chưa có lần nhập hàng nào"
				}
			/>
		</div>
	);
}
