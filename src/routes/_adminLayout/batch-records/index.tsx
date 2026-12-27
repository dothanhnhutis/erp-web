import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import type * as z from "zod";
import type { BatchRecord, BatchRecordListQuery } from "#/api/quality-api";
import {
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { PageHeader } from "#/components/common/page-header";
import { SCROLL_TABS_LIST } from "#/components/common/scroll-tabs";
import { SearchInput } from "#/components/common/search-input";
import { StatusBadge } from "#/components/common/status-badge";
import { Tabs, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { requirePermission } from "#/features/auth/guards";
import { ItemFilter } from "#/features/items/components/item-filter";
import {
	BATCH_RECORD_STATUSES,
	batchRecordStatusMap,
} from "#/features/quality/constants";
import { batchRecordListQueryOptions } from "#/features/quality/queries";
import { ItemCell } from "#/features/stock-docs/components/line-cells";
import { userName } from "#/lib/format";
import {
	enumSearch,
	idSearchSchema,
	listSearchSchema,
	listSearchSetters,
} from "#/lib/list-search";

const searchSchema = listSearchSchema.omit({ sort: true }).extend({
	status: enumSearch(BATCH_RECORD_STATUSES),
	item_id: idSearchSchema,
});
type Search = z.infer<typeof searchSchema>;

export const Route = createFileRoute("/_adminLayout/batch-records/")({
	validateSearch: searchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "PRODUCTION_ORDER_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchQuery(
			batchRecordListQueryOptions(deps satisfies BatchRecordListQuery),
		);
	},
	component: BatchRecordsPage,
});

const col = createDataTableColumns<BatchRecord>();
const columns = col.columns([
	col.accessor("record_number", {
		header: "Số hồ sơ",
		meta: { className: "font-mono whitespace-nowrap" },
	}),
	col.display({
		id: "order",
		header: "Lệnh sản xuất",
		meta: { className: "font-mono whitespace-nowrap" },
		cell: ({ row: { original: r } }) => r.order.order_number,
	}),
	col.display({
		id: "item",
		header: "Hàng hoá",
		cell: ({ row: { original: r } }) => <ItemCell item={r.item} />,
	}),
	col.display({
		id: "batch",
		header: "Mẻ",
		meta: { className: "font-mono whitespace-nowrap" },
		cell: ({ row: { original: r } }) => r.order.batch_no,
	}),
	col.display({
		id: "steps",
		header: "Bước đã kiểm",
		meta: { className: "whitespace-nowrap" },
		cell: ({ row: { original: r } }) =>
			`${r.steps_checked}/${r.steps_total}${r.steps_failed > 0 ? ` · ${r.steps_failed} không đạt` : ""}`,
	}),
	col.accessor("status", {
		header: "Trạng thái",
		cell: ({ getValue }) => (
			<StatusBadge status={getValue()} map={batchRecordStatusMap} />
		),
	}),
	col.display({
		id: "created_by",
		header: "Người lập",
		cell: ({ row: { original: r } }) => userName(r.created_by),
	}),
]);

function BatchRecordsPage() {
	const search = Route.useSearch();
	const list = useQuery(batchRecordListQueryOptions(search));
	const { setSearch, setFilter } = listSearchSetters<Search>(
		Route.useNavigate(),
	);

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Hồ sơ lô sản xuất"
				description="Mỗi lệnh sản xuất một hồ sơ: ghi từng bước, người khác kiểm, rồi gửi duyệt. Lập hồ sơ ở trang lệnh sản xuất đã phát lệnh."
			/>
			<Tabs
				value={search.status ?? "all"}
				onValueChange={(next) =>
					setFilter({
						status: next === "all" ? undefined : (next as Search["status"]),
					})
				}
			>
				<TabsList className={SCROLL_TABS_LIST}>
					<TabsTrigger value="all">Tất cả</TabsTrigger>
					{BATCH_RECORD_STATUSES.map((s) => (
						<TabsTrigger key={s} value={s}>
							{batchRecordStatusMap[s].label}
						</TabsTrigger>
					))}
				</TabsList>
			</Tabs>
			<div className="flex flex-wrap items-center gap-2">
				<SearchInput
					className="w-full sm:w-72"
					value={search.q}
					onChange={(q) => setFilter({ q })}
					placeholder="Tìm số hồ sơ, số lệnh, mẻ, hàng..."
				/>
				<ItemFilter
					value={search.item_id}
					onChange={(item_id) => setFilter({ item_id })}
				/>
			</div>
			<DataTable
				mobileCards
				columns={columns}
				data={list.data?.items}
				getRowId={(r) => r.id}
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
					to: "/batch-records/$recordId",
					params: { recordId: r.id },
				})}
				emptyMessage="Không có hồ sơ lô nào khớp bộ lọc"
			/>
		</div>
	);
}
