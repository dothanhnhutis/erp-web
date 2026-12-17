import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import * as z from "zod";
import globalServices from "#/api/global";
import type { StockSummaryQuery, StockSummaryRow } from "#/api/stock-api";
import {
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { ExportButton } from "#/components/common/export-button";
import { FilterSelect } from "#/components/common/filter-select";
import { PageHeader } from "#/components/common/page-header";
import { SearchInput } from "#/components/common/search-input";
import { requirePermission } from "#/features/auth/guards";
import { ITEM_TYPES, itemTypeOptions } from "#/features/items/constants";
import { ItemCell } from "#/features/stock-docs/components/line-cells";
import { ReportRangeFilter } from "#/features/stock-reports/components/report-range-filter";
import { numberCell } from "#/features/stock-reports/components/stock-card-table";
import { thisMonthRange } from "#/features/stock-reports/constants";
import { summaryQueryOptions } from "#/features/stock-reports/queries";
import { LocationFilter } from "#/features/warehouse/components/warehouse-filters";
import { formatDate, formatMoney, formatNumber } from "#/lib/format";
import {
	enumSearch,
	idSearchSchema,
	listSearchSetters,
} from "#/lib/list-search";
import { sameDecimal } from "#/lib/master-data";

const dateSchema = z.iso.date().optional().catch(undefined);
const searchSchema = z.object({
	from: dateSchema,
	to: dateSchema,
	location_id: idSearchSchema,
	item_type: enumSearch(ITEM_TYPES),
	q: z.string().max(100).optional().catch(undefined),
	page: z.number().int().min(1).max(10_000).optional().catch(undefined),
	page_size: z.number().int().min(1).max(100).optional().catch(undefined),
});
type Search = z.infer<typeof searchSchema>;

function toQuery({ from, to, ...rest }: Search): StockSummaryQuery {
	const fallback = thisMonthRange();
	return from && to && from <= to
		? { ...rest, from, to }
		: { ...rest, ...fallback };
}

export const Route = createFileRoute("/_adminLayout/stock/summary")({
	validateSearch: searchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchQuery(summaryQueryOptions(toQuery(deps)));
	},
	component: StockSummaryPage,
});

const col = createDataTableColumns<StockSummaryRow>();
const qty = (v: string) => (sameDecimal(v, "0") ? "" : formatNumber(v));
const money = (v: string) => (sameDecimal(v, "0") ? "" : formatMoney(v, "VND"));
const groupStart = {
	className: `${numberCell.className} border-l`,
	headerClassName: `${numberCell.headerClassName} border-l`,
};
const groupHeader = { headerClassName: "text-center border-l" };

const columns = col.columns([
	col.display({
		id: "item",
		header: "Hàng hoá",
		cell: ({ row: { original: r } }) => <ItemCell item={r.item} />,
	}),
	col.display({
		id: "uom",
		header: "ĐVT",
		meta: { className: "text-muted-foreground whitespace-nowrap" },
		cell: ({ row: { original: r } }) => r.item.base_uom_code,
	}),
	col.group({
		id: "opening",
		header: "Đầu kỳ",
		meta: groupHeader,
		columns: col.columns([
			col.accessor("opening_qty", {
				header: "SL",
				meta: groupStart,
				cell: ({ getValue }) => qty(getValue()),
			}),
			col.accessor("opening_value", {
				header: "Giá trị",
				meta: numberCell,
				cell: ({ getValue }) => money(getValue()),
			}),
		]),
	}),
	col.group({
		id: "in",
		header: "Nhập",
		meta: groupHeader,
		columns: col.columns([
			col.accessor("in_qty", {
				header: "SL",
				meta: groupStart,
				cell: ({ getValue }) => qty(getValue()),
			}),
			col.accessor("in_value", {
				header: "Giá trị",
				meta: numberCell,
				cell: ({ getValue }) => money(getValue()),
			}),
		]),
	}),
	col.group({
		id: "out",
		header: "Xuất",
		meta: groupHeader,
		columns: col.columns([
			col.accessor("out_qty", {
				header: "SL",
				meta: groupStart,
				cell: ({ getValue }) => qty(getValue()),
			}),
			col.accessor("out_value", {
				header: "Giá trị",
				meta: numberCell,
				cell: ({ getValue }) => money(getValue()),
			}),
		]),
	}),
	col.accessor("adjust_value", {
		header: "Điều chỉnh giá",
		meta: groupStart,
		cell: ({ getValue }) => money(getValue()),
	}),
	col.group({
		id: "closing",
		header: "Cuối kỳ",
		meta: groupHeader,
		columns: col.columns([
			col.accessor("closing_qty", {
				header: "SL",
				meta: {
					...groupStart,
					className: `${groupStart.className} font-medium`,
				},
				cell: ({ getValue }) => formatNumber(getValue()),
			}),
			col.accessor("closing_value", {
				header: "Giá trị",
				meta: {
					...numberCell,
					className: `${numberCell.className} font-medium`,
				},
				cell: ({ getValue }) => formatMoney(getValue(), "VND"),
			}),
		]),
	}),
]);

function StockSummaryPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const query = toQuery(search);
	const list = useQuery(summaryQueryOptions(query));

	const { setSearch, setFilter } = listSearchSetters<Search>(navigate);

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Nhập – xuất – tồn"
				description={`Theo mã hàng, từ ${formatDate(query.from)} đến ${formatDate(query.to)}. Số lượng theo đơn vị cơ sở, giá trị VND; cuối kỳ = đầu kỳ + nhập − xuất (+ điều chỉnh giá vốn). Bấm một dòng để xem thẻ kho.`}
				actions={
					<ExportButton
						fetchFile={() => globalServices.stock.exportSummary(query)}
					/>
				}
			/>

			<div className="flex flex-wrap items-center gap-2">
				<ReportRangeFilter
					value={{ from: query.from, to: query.to }}
					onChange={({ from, to }) => setFilter({ from, to })}
				/>
			</div>
			<div className="flex flex-wrap items-center gap-2">
				<SearchInput
					className="w-full sm:w-72"
					value={search.q}
					onChange={(q) => setFilter({ q })}
					placeholder="Tìm mã / tên hàng..."
				/>
				<LocationFilter
					value={search.location_id}
					onChange={(location_id) => setFilter({ location_id })}
				/>
				<FilterSelect
					value={search.item_type}
					onChange={(item_type) => setFilter({ item_type })}
					options={itemTypeOptions}
					allLabel="Mọi loại hàng"
				/>
			</div>

			<DataTable
				columns={columns}
				data={list.data?.items}
				getRowId={(r) => r.item.id}
				isLoading={list.isPending}
				isFetching={list.isFetching}
				error={list.error}
				onRetry={() => list.refetch()}
				pagination={list.data?.pagination}
				onPageChange={(page) => setSearch({ page })}
				onPageSizeChange={(page_size) =>
					setSearch({ page_size, page: undefined })
				}
				rowLink={(r) => ({
					to: "/stock/card",
					search: {
						item_id: r.item.id,
						from: query.from,
						to: query.to,
						location_id: search.location_id,
					},
				})}
				emptyMessage="Không có hàng nào có tồn hoặc biến động trong khoảng ngày này"
			/>
		</div>
	);
}
