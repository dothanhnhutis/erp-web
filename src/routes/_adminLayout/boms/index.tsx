import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import * as z from "zod";
import type { Bom, BomListQuery } from "#/api/bom-api";
import {
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { FilterSelect } from "#/components/common/filter-select";
import { PageHeader } from "#/components/common/page-header";
import { SearchInput } from "#/components/common/search-input";
import { StatusBadge } from "#/components/common/status-badge";
import { buttonVariants } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { requirePermission } from "#/features/auth/guards";
import { Can } from "#/features/auth/permissions";
import {
	bomDisplayMap,
	bomDisplayStatus,
	productionTypeLabels,
	productionTypeOptions,
	rateToPercent,
} from "#/features/boms/constants";
import { bomListQueryOptions } from "#/features/boms/queries";
import { ItemFilter } from "#/features/items/components/item-filter";
import { ItemCell } from "#/features/stock-docs/components/line-cells";
import { formatDate, formatNumber } from "#/lib/format";
import {
	idSearchSchema,
	listSearchSchema,
	listSearchSetters,
} from "#/lib/list-search";

const PRESETS = ["all", "pending", "draft", "active", "obsolete"] as const;
type Preset = (typeof PRESETS)[number];

const searchSchema = listSearchSchema.extend({
	preset: z.enum(PRESETS).optional().catch(undefined),
	item_id: idSearchSchema,
	component_item_id: idSearchSchema,
	production_type: z
		.enum(["COMPOUNDING", "PACKAGING"])
		.optional()
		.catch(undefined),
	effective_on: z.iso.date().optional().catch(undefined),
});
type Search = z.infer<typeof searchSchema>;

const toQuery = ({ preset, ...search }: Search): BomListQuery => {
	const query: BomListQuery = search;
	if (preset === "pending")
		Object.assign(query, { status: "DRAFT", submitted: true });
	if (preset === "draft")
		Object.assign(query, { status: "DRAFT", submitted: false });
	if (preset === "active") query.status = "ACTIVE";
	if (preset === "obsolete") query.status = "OBSOLETE";
	return query;
};

export const Route = createFileRoute("/_adminLayout/boms/")({
	validateSearch: searchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "BOM_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchQuery(bomListQueryOptions(toQuery(deps)));
	},
	component: BomsPage,
});

const col = createDataTableColumns<Bom>();
const columns = col.columns([
	col.accessor((b) => b.item.code, {
		id: "item_code",
		header: "Hàng ra",
		enableSorting: true,
		cell: ({ row: { original: b } }) => <ItemCell item={b.item} />,
	}),
	col.accessor("version", {
		header: "Phiên bản",
		enableSorting: true,
		sortDescFirst: true,
		meta: { className: "font-mono" },
		cell: ({ getValue }) => `v${getValue()}`,
	}),
	col.accessor("production_type", {
		header: "Loại SX",
		meta: { className: "whitespace-nowrap" },
		cell: ({ getValue }) => productionTypeLabels[getValue()],
	}),
	col.display({
		id: "output",
		header: "Quy chiếu",
		meta: {
			className: "whitespace-nowrap text-right",
			headerClassName: "text-right",
		},
		cell: ({ row: { original: b } }) => (
			<div>
				{formatNumber(b.output_qty)} {b.uom_code}
				<div className="text-xs text-muted-foreground">
					HS {rateToPercent(b.yield_rate) || "0"}% · {b.line_count} dòng
				</div>
			</div>
		),
	}),
	col.accessor("effective_from", {
		header: "Hiệu lực",
		enableSorting: true,
		sortDescFirst: true,
		meta: { className: "whitespace-nowrap" },
		cell: ({ row: { original: b } }) => (
			<div>
				Từ {formatDate(b.effective_from)}
				<div className="text-xs text-muted-foreground">
					{b.effective_to
						? `đến trước ${formatDate(b.effective_to)}`
						: "không hạn"}
				</div>
			</div>
		),
	}),
	col.accessor("status", {
		header: "Trạng thái",
		enableSorting: true,
		cell: ({ row: { original: b } }) => (
			<StatusBadge status={bomDisplayStatus(b)} map={bomDisplayMap} />
		),
	}),
]);

function BomsPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const preset = search.preset ?? "all";
	const list = useQuery(bomListQueryOptions(toQuery(search)));

	const { setSearch, setFilter } = listSearchSetters<Search>(navigate);

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Công thức sản xuất"
				description="Công thức (BOM) theo phiên bản: nháp → gửi duyệt → đang dùng (trong khoảng hiệu lực) → ngưng. Lệnh sản xuất lấy công thức đang dùng tại ngày bắt đầu."
				actions={
					<Can perm="BOM_CREATE">
						<Link to="/boms/new" className={buttonVariants()}>
							<PlusIcon />
							Tạo công thức
						</Link>
					</Can>
				}
			/>

			<Tabs
				value={preset}
				onValueChange={(next) =>
					setFilter({ preset: next === "all" ? undefined : (next as Preset) })
				}
			>
				<TabsList className="max-w-full justify-start overflow-x-auto">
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
					placeholder="Tìm hàng ra, ghi chú..."
				/>
				<ItemFilter
					value={search.item_id}
					onChange={(item_id) => setFilter({ item_id })}
					stockTrackedOnly={false}
				/>
				<ItemFilter
					value={search.component_item_id}
					onChange={(component_item_id) => setFilter({ component_item_id })}
					stockTrackedOnly={false}
					placeholder="Có dùng thành phần..."
				/>
				<FilterSelect
					value={search.production_type}
					onChange={(production_type) => setFilter({ production_type })}
					options={productionTypeOptions}
					allLabel="Mọi loại SX"
				/>
				<div className="flex items-center gap-1.5 text-sm text-muted-foreground">
					<span className="whitespace-nowrap">Hiệu lực ngày</span>
					<Input
						type="date"
						aria-label="Đang dùng, có hiệu lực tại ngày"
						className="w-38"
						value={search.effective_on ?? ""}
						onChange={(e) =>
							setFilter({ effective_on: e.target.value || undefined })
						}
					/>
				</div>
			</div>

			<DataTable
				columns={columns}
				data={list.data?.items}
				getRowId={(b) => b.id}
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
				onRowClick={(b) =>
					navigate({ to: "/boms/$bomId", params: { bomId: b.id } })
				}
				emptyMessage={
					preset === "pending"
						? "Không có công thức nào chờ duyệt"
						: "Không có công thức nào khớp bộ lọc"
				}
			/>
		</div>
	);
}
