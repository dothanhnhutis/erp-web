import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ClipboardListIcon } from "lucide-react";
import * as z from "zod";
import globalServices from "#/api/global";
import type { StockCardQuery } from "#/api/stock-api";
import { CodeName } from "#/components/common/code-name";
import { DataTable } from "#/components/common/data-table";
import { ExportButton } from "#/components/common/export-button";
import { PageHeader } from "#/components/common/page-header";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { requirePermission } from "#/features/auth/guards";
import { ItemFilter } from "#/features/items/components/item-filter";
import { LotFilter } from "#/features/lots/components/lot-filter";
import { ReportRangeFilter } from "#/features/stock-reports/components/report-range-filter";
import {
	StockTotalsRow,
	stockCardColumns,
} from "#/features/stock-reports/components/stock-card-table";
import { thisMonthRange } from "#/features/stock-reports/constants";
import { itemCardQueryOptions } from "#/features/stock-reports/queries";
import {
	BinFilter,
	LocationFilter,
} from "#/features/warehouse/components/warehouse-filters";
import { formatDate } from "#/lib/format";
import { idSearchSchema, listSearchSetters } from "#/lib/list-search";

const dateSchema = z.iso.date().optional().catch(undefined);
const searchSchema = z.object({
	item_id: idSearchSchema,
	from: dateSchema,
	to: dateSchema,
	location_id: idSearchSchema,
	lot_id: idSearchSchema,
	storage_bin_id: idSearchSchema,
	page: z.number().int().min(1).max(10_000).optional().catch(undefined),
	page_size: z.number().int().min(1).max(100).optional().catch(undefined),
});
type Search = z.infer<typeof searchSchema>;

function toQuery({ item_id: _, from, to, ...rest }: Search): StockCardQuery {
	const fallback = thisMonthRange();
	const range =
		from && to && from <= to
			? { from, to }
			: { from: fallback.from, to: fallback.to };
	return { ...rest, ...range };
}

export const Route = createFileRoute("/_adminLayout/stock/card")({
	validateSearch: searchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		if (deps.item_id)
			void context.queryClient.prefetchQuery(
				itemCardQueryOptions(deps.item_id, toQuery(deps)),
			);
	},
	component: StockCardPage,
});

const columns = stockCardColumns({ showLot: true });

function StockCardPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const query = toQuery(search);
	const card = useQuery({
		...itemCardQueryOptions(search.item_id ?? "", query),
		enabled: !!search.item_id,
	});

	const { setSearch, setFilter } = listSearchSetters<Search>(navigate);

	const item = card.data?.item;

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Thẻ kho"
				description="Biến động của một mặt hàng trong khoảng ngày: tồn đầu kỳ, từng bút toán nhập / xuất kèm tồn luỹ kế, tồn cuối kỳ."
				actions={
					<ExportButton
						fetchFile={() =>
							globalServices.stock.exportItemCard(search.item_id ?? "", query)
						}
						disabled={!search.item_id}
					/>
				}
			/>

			<div className="flex flex-wrap items-center gap-2">
				<ItemFilter
					value={search.item_id}
					onChange={(item_id) => setFilter({ item_id, lot_id: undefined })}
					className="w-72"
				/>
				<ReportRangeFilter
					value={{ from: query.from, to: query.to }}
					onChange={({ from, to }) => setFilter({ from, to })}
				/>
			</div>
			<div className="flex flex-wrap items-center gap-2">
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
				{search.item_id && (
					<LotFilter
						value={search.lot_id}
						itemId={search.item_id}
						onChange={(lot_id) => setFilter({ lot_id })}
					/>
				)}
			</div>

			{!search.item_id ? (
				<Card>
					<CardContent className="flex flex-col items-center gap-2 py-12 text-center text-muted-foreground">
						<ClipboardListIcon className="size-8" />
						Chọn một mặt hàng để xem thẻ kho.
					</CardContent>
				</Card>
			) : (
				<>
					{card.data && (
						<StockTotalsRow
							totals={card.data.totals}
							base={card.data.item.base_uom_code}
						/>
					)}
					<Card>
						<CardHeader>
							<CardTitle>
								{item ? (
									<Link
										to="/items/$itemId"
										params={{ itemId: item.id }}
										className="hover:underline"
									>
										<CodeName name={item.name} code={item.code} />
									</Link>
								) : (
									"Thẻ kho"
								)}
							</CardTitle>
							<CardDescription>
								Từ {formatDate(query.from)} đến {formatDate(query.to)}.
								{item && ` Số lượng theo ${item.base_uom_code}; giá trị VND.`}
							</CardDescription>
						</CardHeader>
						<CardContent>
							<DataTable
								columns={columns}
								data={card.data?.entries.items}
								getRowId={(e) => e.id}
								isLoading={card.isPending}
								isFetching={card.isFetching}
								error={card.error}
								onRetry={() => card.refetch()}
								pagination={card.data?.entries.pagination}
								onPageChange={(page) => setSearch({ page })}
								onPageSizeChange={(page_size) =>
									setSearch({ page_size, page: undefined })
								}
								emptyMessage="Không có biến động nào trong khoảng ngày này."
							/>
						</CardContent>
					</Card>
				</>
			)}
		</div>
	);
}
