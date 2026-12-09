import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import * as z from "zod";
import type { MarketLotSummary } from "#/api/lot-api";
import {
	copyAction,
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { DateRangeFilter } from "#/components/common/date-range-filter";
import { PageHeader } from "#/components/common/page-header";
import { SearchInput } from "#/components/common/search-input";
import { requirePermission } from "#/features/auth/guards";
import { ItemFilter } from "#/features/items/components/item-filter";
import { marketLotListQueryOptions } from "#/features/market-lots/queries";
import { formatDate, formatNumber } from "#/lib/format";
import {
	idSearchSchema,
	listSearchSchema,
	listSearchSetters,
} from "#/lib/list-search";

const dateSchema = z.iso.date().optional().catch(undefined);

const searchSchema = listSearchSchema.extend({
	item_id: idSearchSchema,
	from: dateSchema,
	to: dateSchema,
});
type Search = z.infer<typeof searchSchema>;

export const Route = createFileRoute("/_adminLayout/market-lots/")({
	validateSearch: searchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps: { sort: _, ...query } }) => {
		void context.queryClient.prefetchQuery(marketLotListQueryOptions(query));
	},
	component: MarketLotsPage,
});

const qty = (value: string, s: MarketLotSummary) =>
	`${formatNumber(value)} ${s.item.base_uom_code}`;

const col = createDataTableColumns<MarketLotSummary>();
const columns = col.columns([
	col.accessor("market_lot_code", {
		header: "Số lô thị trường",
		meta: { className: "font-mono text-sm whitespace-nowrap" },
	}),
	col.display({
		id: "item",
		header: "Hàng hoá",
		cell: ({ row: { original: s } }) => (
			<div className="min-w-0 max-w-64">
				<div className="truncate">{s.item.name}</div>
				<div className="font-mono text-xs text-muted-foreground">
					{s.item.code}
				</div>
			</div>
		),
	}),
	col.accessor("batch_count", {
		header: "Số mẻ",
		meta: { className: "text-right", headerClassName: "text-right" },
	}),
	col.display({
		id: "produced",
		header: "Đã sản xuất",
		meta: {
			className: "text-right whitespace-nowrap",
			headerClassName: "text-right",
		},
		cell: ({ row: { original: s } }) => qty(s.produced_qty_base, s),
	}),
	col.display({
		id: "sold",
		header: "Đã xuất bán",
		meta: {
			className: "text-right whitespace-nowrap",
			headerClassName: "text-right",
		},
		cell: ({ row: { original: s } }) => qty(s.sold_qty_base, s),
	}),
	col.display({
		id: "on_hand",
		header: "Tồn",
		meta: {
			className: "text-right whitespace-nowrap",
			headerClassName: "text-right",
		},
		cell: ({ row: { original: s } }) => qty(s.on_hand_qty_base, s),
	}),
	col.display({
		id: "mfg",
		header: "Ngày sản xuất",
		meta: { className: "whitespace-nowrap text-muted-foreground" },
		cell: ({ row: { original: s } }) =>
			s.first_mfg_date === s.last_mfg_date
				? formatDate(s.first_mfg_date)
				: `${formatDate(s.first_mfg_date)} – ${formatDate(s.last_mfg_date)}`,
	}),
]);

function MarketLotsPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const { sort: _, ...query } = search;
	const list = useQuery(marketLotListQueryOptions(query));
	const { setSearch, setFilter } = listSearchSetters<Search>(navigate);

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Lô thị trường"
				description="Số lô in trên bao bì thành phẩm. Một số có thể gồm nhiều mẻ (lô nội bộ); mở để xem các mẻ, nguồn nguyên liệu và nơi đã xuất bán."
			/>

			<div className="flex flex-wrap items-center gap-2">
				<SearchInput
					className="w-full sm:w-72"
					value={search.q}
					onChange={(q) => setFilter({ q })}
					placeholder="Tìm số lô thị trường, hàng hoá..."
				/>
				<ItemFilter
					value={search.item_id}
					onChange={(item_id) => setFilter({ item_id })}
				/>
				<DateRangeFilter
					label="Ngày sản xuất"
					from={search.from}
					to={search.to}
					onChange={({ from, to }) => setFilter({ from, to })}
				/>
			</div>

			<DataTable
				mobileCards
				columns={columns}
				data={list.data?.items}
				getRowId={(s) => `${s.market_lot_code}|${s.item.id}`}
				isLoading={list.isPending}
				isFetching={list.isFetching}
				error={list.error}
				onRetry={() => list.refetch()}
				pagination={list.data?.pagination}
				onPageChange={(page) => setSearch({ page })}
				onPageSizeChange={(page_size) =>
					setSearch({ page_size, page: undefined })
				}
				rowLink={(s) => ({
					to: "/market-lots/$code",
					params: { code: s.market_lot_code },
					search: { item_id: s.item.id },
				})}
				rowActions={(s) => [copyAction("số lô thị trường", s.market_lot_code)]}
				emptyMessage="Chưa có số lô thị trường nào khớp bộ lọc"
			/>
		</div>
	);
}
