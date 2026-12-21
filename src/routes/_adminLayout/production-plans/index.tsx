import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import * as z from "zod";
import type { ProductionPlan } from "#/api/production-plan-api";
import {
	copyAction,
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { PageHeader } from "#/components/common/page-header";
import { SCROLL_TABS_LIST } from "#/components/common/scroll-tabs";
import { SearchInput } from "#/components/common/search-input";
import { StatusBadge } from "#/components/common/status-badge";
import { buttonVariants } from "#/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { requirePermission } from "#/features/auth/guards";
import { Can } from "#/features/auth/permissions";
import { planStatusMap } from "#/features/production-plans/constants";
import { planListQueryOptions } from "#/features/production-plans/queries";
import { formatDate, formatDateTime, userName } from "#/lib/format";
import { listSearchSchema, listSearchSetters } from "#/lib/list-search";

const STATUSES = ["DRAFT", "CONFIRMED", "CANCELLED"] as const;

const searchSchema = listSearchSchema.extend({
	status: z.enum(STATUSES).optional().catch(undefined),
});
type Search = z.infer<typeof searchSchema>;

export const Route = createFileRoute("/_adminLayout/production-plans/")({
	validateSearch: searchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "PRODUCTION_ORDER_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchQuery(planListQueryOptions(deps));
	},
	component: ProductionPlansPage,
});

const col = createDataTableColumns<ProductionPlan>();
const columns = col.columns([
	col.accessor("plan_number", {
		header: "Số kế hoạch",
		enableSorting: true,
		sortDescFirst: true,
		cell: ({ row: { original: p } }) => (
			<div>
				<div className="font-mono text-sm">{p.plan_number}</div>
				{p.title && (
					<div className="text-xs text-muted-foreground">{p.title}</div>
				)}
			</div>
		),
	}),
	col.accessor("first_date", {
		header: "Sản xuất từ",
		enableSorting: true,
		sortDescFirst: true,
		meta: { className: "whitespace-nowrap" },
		cell: ({ getValue }) => formatDate(getValue()),
	}),
	col.display({
		id: "counts",
		header: "Quy mô",
		cell: ({ row: { original: p } }) => (
			<div className="text-sm">
				{p.line_count} sản phẩm
				{p.purchase_order_count > 0 && (
					<div className="text-xs text-muted-foreground">
						{p.purchase_order_count} đơn mua
					</div>
				)}
			</div>
		),
	}),
	col.accessor("created_at", {
		header: "Lập",
		enableSorting: true,
		sortDescFirst: true,
		meta: { className: "whitespace-nowrap" },
		cell: ({ row: { original: p } }) => (
			<div>
				<div>{formatDateTime(p.created_at)}</div>
				<div className="text-xs text-muted-foreground">
					{userName(p.created_by)}
				</div>
			</div>
		),
	}),
	col.accessor("status", {
		header: "Trạng thái",
		enableSorting: true,
		cell: ({ getValue }) => (
			<StatusBadge status={getValue()} map={planStatusMap} />
		),
	}),
]);

function ProductionPlansPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const list = useQuery(planListQueryOptions(search));
	const { setSearch, setFilter } = listSearchSetters<Search>(navigate);

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Kế hoạch sản xuất"
				description="Chọn công thức và số lượng cần sản xuất → hệ thống trừ tồn kho, tính hàng cần mua → chốt kế hoạch → tạo đơn mua nháp."
				actions={
					<Can perm="PRODUCTION_ORDER_CREATE">
						<Link to="/production-plans/new" className={buttonVariants()}>
							<PlusIcon />
							Lập kế hoạch
						</Link>
					</Can>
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
					{STATUSES.map((s) => (
						<TabsTrigger key={s} value={s}>
							{planStatusMap[s].label}
						</TabsTrigger>
					))}
				</TabsList>
			</Tabs>

			<SearchInput
				className="w-full sm:w-72"
				value={search.q}
				onChange={(q) => setFilter({ q })}
				placeholder="Tìm số, tên kế hoạch..."
			/>

			<DataTable
				mobileCards
				columns={columns}
				data={list.data?.items}
				getRowId={(p) => p.id}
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
				rowLink={(p) => ({
					to: "/production-plans/$planId",
					params: { planId: p.id },
				})}
				rowActions={(p) => [copyAction("số kế hoạch", p.plan_number)]}
				emptyMessage="Chưa có kế hoạch sản xuất nào"
			/>
		</div>
	);
}
