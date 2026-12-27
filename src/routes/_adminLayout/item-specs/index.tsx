import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import * as z from "zod";
import type { ItemSpec, ItemSpecListQuery } from "#/api/quality-api";
import {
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
import { ItemFilter } from "#/features/items/components/item-filter";
import { specDisplayStatus, specStatusMap } from "#/features/quality/constants";
import { specListQueryOptions } from "#/features/quality/queries";
import { ItemCell } from "#/features/stock-docs/components/line-cells";
import { formatDateTime, userName } from "#/lib/format";
import {
	idSearchSchema,
	listSearchSchema,
	listSearchSetters,
} from "#/lib/list-search";

const PRESETS = ["all", "pending", "draft", "active", "obsolete"] as const;
type Preset = (typeof PRESETS)[number];

const searchSchema = listSearchSchema.omit({ sort: true }).extend({
	preset: z.enum(PRESETS).optional().catch(undefined),
	item_id: idSearchSchema,
});
type Search = z.infer<typeof searchSchema>;

const presetQuery: Record<Preset, ItemSpecListQuery> = {
	all: {},
	pending: { status: "DRAFT", submitted: true },
	draft: { status: "DRAFT", submitted: false },
	active: { status: "ACTIVE" },
	obsolete: { status: "OBSOLETE" },
};

const toQuery = ({ preset = "all", ...search }: Search): ItemSpecListQuery => ({
	...search,
	...presetQuery[preset],
});

export const Route = createFileRoute("/_adminLayout/item-specs/")({
	validateSearch: searchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "ITEM_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchQuery(specListQueryOptions(toQuery(deps)));
	},
	component: ItemSpecsPage,
});

const col = createDataTableColumns<ItemSpec>();
const columns = col.columns([
	col.display({
		id: "item",
		header: "Hàng hoá",
		cell: ({ row: { original: s } }) => <ItemCell item={s.item} />,
	}),
	col.accessor("version", {
		header: "Phiên bản",
		meta: { className: "font-mono" },
		cell: ({ getValue }) => `v${getValue()}`,
	}),
	col.accessor("criteria_count", { header: "Số chỉ tiêu" }),
	col.accessor("status", {
		header: "Trạng thái",
		cell: ({ row: { original: s } }) => (
			<StatusBadge status={specDisplayStatus(s)} map={specStatusMap} />
		),
	}),
	col.display({
		id: "approved",
		header: "Duyệt",
		meta: { className: "whitespace-nowrap" },
		cell: ({ row: { original: s } }) =>
			s.approved ? (
				<div>
					{userName(s.approved.by)}
					<div className="text-xs text-muted-foreground">
						{formatDateTime(s.approved.at)}
					</div>
				</div>
			) : (
				"—"
			),
	}),
]);

function ItemSpecsPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const list = useQuery(specListQueryOptions(toQuery(search)));
	const { setSearch, setFilter } = listSearchSetters<Search>(navigate);

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Tiêu chuẩn chất lượng"
				description="Chỉ tiêu và giới hạn phải đạt của từng mặt hàng. Mỗi hàng có một bản đang dùng; sửa thì lập phiên bản mới và gửi duyệt."
				actions={
					<Can perm="LOT_QC">
						<Link to="/item-specs/new" className={buttonVariants()}>
							<PlusIcon />
							Lập tiêu chuẩn
						</Link>
					</Can>
				}
			/>
			<Tabs
				value={search.preset ?? "all"}
				onValueChange={(next) =>
					setFilter({ preset: next === "all" ? undefined : (next as Preset) })
				}
			>
				<TabsList className={SCROLL_TABS_LIST}>
					<TabsTrigger value="all">Tất cả</TabsTrigger>
					<TabsTrigger value="pending">Chờ duyệt</TabsTrigger>
					<TabsTrigger value="draft">Nháp</TabsTrigger>
					<TabsTrigger value="active">Đang dùng</TabsTrigger>
					<TabsTrigger value="obsolete">Ngưng dùng</TabsTrigger>
				</TabsList>
			</Tabs>
			<div className="flex flex-wrap items-center gap-2">
				<SearchInput
					className="w-full sm:w-72"
					value={search.q}
					onChange={(q) => setFilter({ q })}
					placeholder="Tìm mã hàng, tên hàng..."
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
				getRowId={(s) => s.id}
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
					to: "/item-specs/$specId",
					params: { specId: s.id },
				})}
				emptyMessage="Không có tiêu chuẩn nào khớp bộ lọc"
			/>
		</div>
	);
}
