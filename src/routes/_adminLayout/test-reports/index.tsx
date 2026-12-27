import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import type * as z from "zod";
import type { TestReport, TestReportListQuery } from "#/api/quality-api";
import {
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { FilterSelect } from "#/components/common/filter-select";
import { PageHeader } from "#/components/common/page-header";
import { SCROLL_TABS_LIST } from "#/components/common/scroll-tabs";
import { SearchInput } from "#/components/common/search-input";
import { StatusBadge } from "#/components/common/status-badge";
import { Tabs, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { requirePermission } from "#/features/auth/guards";
import { ItemFilter } from "#/features/items/components/item-filter";
import { NewReportButton } from "#/features/quality/components/new-report-button";
import {
	reportStatusMap,
	TEST_REPORT_STATUSES,
	testResultMap,
} from "#/features/quality/constants";
import { reportListQueryOptions } from "#/features/quality/queries";
import { ItemCell } from "#/features/stock-docs/components/line-cells";
import { formatDate, userName } from "#/lib/format";
import {
	enumSearch,
	idSearchSchema,
	listSearchSchema,
	listSearchSetters,
} from "#/lib/list-search";

const searchSchema = listSearchSchema.omit({ sort: true }).extend({
	status: enumSearch(TEST_REPORT_STATUSES),
	result: enumSearch(["PASS", "FAIL"]),
	item_id: idSearchSchema,
	lot_id: idSearchSchema,
});
type Search = z.infer<typeof searchSchema>;

export const Route = createFileRoute("/_adminLayout/test-reports/")({
	validateSearch: searchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchQuery(
			reportListQueryOptions(deps satisfies TestReportListQuery),
		);
	},
	component: TestReportsPage,
});

const col = createDataTableColumns<TestReport>();
const columns = col.columns([
	col.accessor("report_number", {
		header: "Số phiếu",
		meta: { className: "font-mono whitespace-nowrap" },
	}),
	col.display({
		id: "item",
		header: "Hàng hoá",
		cell: ({ row: { original: r } }) => <ItemCell item={r.item} />,
	}),
	col.display({
		id: "lot",
		header: "Lô",
		meta: { className: "font-mono whitespace-nowrap" },
		cell: ({ row: { original: r } }) => r.lot.lot_code,
	}),
	col.accessor("tested_on", {
		header: "Ngày kiểm",
		meta: { className: "whitespace-nowrap" },
		cell: ({ getValue }) => formatDate(getValue()),
	}),
	col.accessor("result", {
		header: "Kết quả",
		cell: ({ getValue }) => {
			const result = getValue();
			return result ? <StatusBadge status={result} map={testResultMap} /> : "—";
		},
	}),
	col.accessor("status", {
		header: "Trạng thái",
		cell: ({ getValue }) => (
			<StatusBadge status={getValue()} map={reportStatusMap} />
		),
	}),
	col.display({
		id: "created_by",
		header: "Người lập",
		cell: ({ row: { original: r } }) => userName(r.created_by),
	}),
]);

function TestReportsPage() {
	const search = Route.useSearch();
	const routeNavigate = Route.useNavigate();
	const navigate = useNavigate();
	const list = useQuery(reportListQueryOptions(search));
	const { setSearch, setFilter } = listSearchSetters<Search>(routeNavigate);

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Phiếu kiểm nghiệm"
				description="Kết quả kiểm của từng lô theo tiêu chuẩn chất lượng: nhập kết quả → gửi duyệt → người khác duyệt."
				actions={
					<NewReportButton
						onCreated={(id) =>
							navigate({
								to: "/test-reports/$reportId",
								params: { reportId: id },
							})
						}
					/>
				}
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
					{TEST_REPORT_STATUSES.map((s) => (
						<TabsTrigger key={s} value={s}>
							{reportStatusMap[s].label}
						</TabsTrigger>
					))}
				</TabsList>
			</Tabs>
			<div className="flex flex-wrap items-center gap-2">
				<SearchInput
					className="w-full sm:w-72"
					value={search.q}
					onChange={(q) => setFilter({ q })}
					placeholder="Tìm số phiếu, mã lô, hàng..."
				/>
				<ItemFilter
					value={search.item_id}
					onChange={(item_id) => setFilter({ item_id })}
				/>
				<FilterSelect
					value={search.result}
					onChange={(result) => setFilter({ result })}
					options={[
						{ value: "PASS", label: "Đạt" },
						{ value: "FAIL", label: "Không đạt" },
					]}
					allLabel="Mọi kết quả"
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
					to: "/test-reports/$reportId",
					params: { reportId: r.id },
				})}
				emptyMessage="Không có phiếu kiểm nghiệm nào khớp bộ lọc"
			/>
		</div>
	);
}
