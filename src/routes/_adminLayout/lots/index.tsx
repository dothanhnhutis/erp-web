import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import type { RowSelectionState } from "@tanstack/react-table";
import { ArrowRightLeftIcon, GitBranchIcon, HistoryIcon } from "lucide-react";
import { useState } from "react";
import * as z from "zod";
import type { Lot, LotListQuery } from "#/api/lot-api";
import {
	copyAction,
	createDataTableColumns,
	DataTable,
	selectionColumn,
} from "#/components/common/data-table";
import { FilterSelect } from "#/components/common/filter-select";
import { PageHeader } from "#/components/common/page-header";
import { SearchInput } from "#/components/common/search-input";
import { buttonVariants } from "#/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { requirePermission } from "#/features/auth/guards";
import { Can } from "#/features/auth/permissions";
import { ItemFilter } from "#/features/items/components/item-filter";
import {
	PrintLotPackagesButton,
	PrintLotStatusButton,
} from "#/features/labels/components/print-buttons";
import { LotFlags, LotStatusBadge } from "#/features/lots/components/lot-flags";
import { LOT_PENDINGS, lotPendingOptions } from "#/features/lots/constants";
import { lotsListQueryOptions } from "#/features/lots/queries";
import { DocLink } from "#/features/stock-docs/components/doc-link";
import {
	LOT_STATUSES,
	lotStatusOptions,
	MAX_PREFILL_LOTS,
} from "#/features/stock-docs/constants";
import { binTypeOptions } from "#/features/warehouse/constants";
import { formatDateTime, formatNumber } from "#/lib/format";
import {
	boolFilterSchema,
	enumSearch,
	idSearchSchema,
	listSearchSchema,
	listSearchSetters,
	toBoolFilter,
} from "#/lib/list-search";
import { formatPartialDate } from "#/lib/partial-date";
import { cn } from "#/lib/utils";

const PRESETS = ["all", "qc", "retest", "putaway", "expired"] as const;
type Preset = (typeof PRESETS)[number];

const searchSchema = listSearchSchema.extend({
	preset: z.enum(PRESETS).optional().catch(undefined),
	item_id: idSearchSchema,
	vendor_lot_id: idSearchSchema,
	status: enumSearch(LOT_STATUSES),
	pending: enumSearch(LOT_PENDINGS),
	bin_type: z
		.enum(["TEMPORARY", "PRESERVATION", "DISPOSAL", "RETURNS"])
		.optional()
		.catch(undefined),
	has_stock: boolFilterSchema,
});
type Search = z.infer<typeof searchSchema>;

const toQuery = ({ preset, has_stock, ...search }: Search): LotListQuery => {
	const query: LotListQuery = {
		...search,
		has_stock: toBoolFilter(has_stock),
	};
	if (preset === "qc") query.status = "QUARANTINE";
	if (preset === "retest") query.status = "RETEST";
	if (preset === "putaway") {
		query.status = "RELEASED";
		query.bin_type = "TEMPORARY";
	}
	if (preset === "expired") {
		query.expired = true;
		query.has_stock = true;
	}
	return query;
};

export const Route = createFileRoute("/_adminLayout/lots/")({
	validateSearch: searchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchQuery(lotsListQueryOptions(toQuery(deps)));
	},
	component: LotsPage,
});

const col = createDataTableColumns<Lot>();
const columns = [
	selectionColumn<Lot>(),
	...col.columns([
		col.accessor("lot_code", {
			header: "Mã lô",
			enableSorting: true,
			meta: { className: "font-mono text-sm whitespace-nowrap" },
		}),
		col.accessor((lot) => lot.item.code, {
			id: "item_code",
			header: "Hàng hoá",
			enableSorting: true,
			cell: ({ row: { original: lot } }) => (
				<div className="min-w-0 max-w-64">
					<div className="truncate">{lot.item.name}</div>
					<div className="font-mono text-xs text-muted-foreground">
						{lot.item.code}
					</div>
				</div>
			),
		}),
		col.display({
			id: "vendor_lot",
			header: "Lô NCC",
			cell: ({ row: { original: lot } }) =>
				lot.vendor_lot ? (
					<div className="text-xs">
						<div className="font-mono">{lot.vendor_lot.vendor_lot_code}</div>
					</div>
				) : (
					<span className="text-muted-foreground">—</span>
				),
		}),
		col.accessor("status", {
			header: "Trạng thái",
			cell: ({ row: { original: lot } }) => (
				<div className="flex max-w-56 flex-wrap gap-1">
					<LotStatusBadge lot={lot} />
					<LotFlags lot={lot} />
				</div>
			),
		}),
		col.accessor("expiry_date", {
			header: "Hạn dùng",
			enableSorting: true,
			meta: { className: "whitespace-nowrap" },
			cell: ({ row: { original: lot } }) => (
				<span className={cn(lot.is_expired && "font-medium text-destructive")}>
					{formatPartialDate(lot.expiry_date)}
				</span>
			),
		}),
		col.accessor("qty_base", {
			header: "Tồn",
			enableSorting: true,
			sortDescFirst: true,
			meta: {
				className: "text-right whitespace-nowrap",
				headerClassName: "text-right",
			},
			cell: ({ row: { original: lot } }) =>
				`${formatNumber(lot.qty_base)} ${lot.item.base_uom_code}`,
		}),
		col.accessor("received_at", {
			header: "Ngày nhận",
			enableSorting: true,
			sortDescFirst: true,
			meta: { className: "whitespace-nowrap text-muted-foreground" },
			cell: ({ getValue }) => formatDateTime(getValue()),
		}),
		col.display({
			id: "source",
			header: "Nguồn",
			meta: { className: "text-xs whitespace-nowrap" },
			cell: ({ row: { original: lot } }) =>
				lot.source ? <DocLink doc={lot.source} /> : "—",
		}),
	]),
];

const stockOptions = [
	{ value: "true", label: "Còn tồn" },
	{ value: "false", label: "Hết tồn" },
] as const;

function LotsPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const preset = search.preset ?? "all";
	const list = useQuery(lotsListQueryOptions(toQuery(search)));
	const [selection, setSelection] = useState<RowSelectionState>({});
	const selectedIds = Object.keys(selection).filter((id) => selection[id]);

	const { setSearch, setFilter: applyFilter } =
		listSearchSetters<Search>(navigate);
	const setFilter = (patch: Partial<Search>) => {
		setSelection({});
		applyFilter(patch);
	};

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Lô hàng"
				description="Lô nội bộ sinh ra khi nhập kho / tồn đầu kỳ / sản xuất: trạng thái QC, hạn dùng, tồn theo vị trí."
				actions={
					<>
						<PrintLotStatusButton
							lotIds={selectedIds}
							label={
								selectedIds.length > 0
									? `In nhãn lô (${selectedIds.length})`
									: "In nhãn lô"
							}
						/>
						<PrintLotPackagesButton
							lotIds={selectedIds}
							label={
								selectedIds.length > 0
									? `In nhãn thùng (${selectedIds.length} lô)`
									: "In nhãn thùng"
							}
						/>
						{selectedIds.length > 0 && (
							<Can perm="STOCK_TRANSFER_CREATE">
								<Link
									to="/stock-transfers/new"
									search={{
										lot_ids: selectedIds.slice(0, MAX_PREFILL_LOTS).join(","),
									}}
									className={buttonVariants()}
								>
									<ArrowRightLeftIcon />
									{preset === "putaway" ? "Cất hàng" : "Chuyển kho"} (
									{Math.min(selectedIds.length, MAX_PREFILL_LOTS)})
								</Link>
							</Can>
						)}
					</>
				}
			/>

			<Tabs
				value={preset}
				onValueChange={(next) =>
					setFilter({ preset: next === "all" ? undefined : (next as Preset) })
				}
			>
				<TabsList>
					<TabsTrigger value="all">Tất cả</TabsTrigger>
					<TabsTrigger value="qc">Chờ QC</TabsTrigger>
					<TabsTrigger value="retest">Chờ kiểm nghiệm lại</TabsTrigger>
					<TabsTrigger value="putaway">Chờ cất hàng</TabsTrigger>
					<TabsTrigger value="expired">Hết hạn còn tồn</TabsTrigger>
				</TabsList>
			</Tabs>

			<div className="flex flex-wrap items-center gap-2">
				<SearchInput
					className="w-full sm:w-72"
					value={search.q}
					onChange={(q) => setFilter({ q })}
					placeholder="Tìm mã lô, lô NCC, hàng hoá..."
				/>
				<ItemFilter
					value={search.item_id}
					onChange={(item_id) => setFilter({ item_id })}
				/>
				{preset === "all" && (
					<>
						<FilterSelect
							value={search.status}
							onChange={(status) => setFilter({ status })}
							options={lotStatusOptions}
							allLabel="Mọi trạng thái QC"
						/>
						<FilterSelect
							value={search.bin_type}
							onChange={(bin_type) => setFilter({ bin_type })}
							options={binTypeOptions}
							allLabel="Mọi loại vị trí"
						/>
					</>
				)}
				<FilterSelect
					value={search.pending}
					onChange={(pending) => setFilter({ pending })}
					options={lotPendingOptions}
					allLabel="Việc còn thiếu: tất cả"
				/>
				{preset !== "expired" && (
					<FilterSelect
						value={search.has_stock}
						onChange={(has_stock) => setFilter({ has_stock })}
						options={stockOptions}
						allLabel="Tồn: tất cả"
					/>
				)}
			</div>

			<DataTable
				mobileCards
				columns={columns}
				data={list.data?.items}
				getRowId={(lot) => lot.id}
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
				rowSelection={selection}
				onRowSelectionChange={setSelection}
				enableRowSelection
				rowLink={(lot) => ({ to: "/lots/$lotId", params: { lotId: lot.id } })}
				rowActions={(lot) => [
					{
						label: "Xem truy xuất",
						icon: GitBranchIcon,
						onSelect: () =>
							navigate({
								to: "/lots/$lotId",
								params: { lotId: lot.id },
								search: { tab: "trace" },
							}),
					},
					{
						label: "Xem thẻ kho của lô",
						icon: HistoryIcon,
						onSelect: () =>
							navigate({
								to: "/lots/$lotId",
								params: { lotId: lot.id },
								search: { tab: "movements" },
							}),
					},
					copyAction("mã lô", lot.lot_code),
				]}
				emptyMessage={
					preset === "qc"
						? "Không có lô nào chờ QC"
						: preset === "retest"
							? "Không có lô nào chờ kiểm nghiệm lại"
							: preset === "putaway"
								? "Không có lô đã duyệt nào còn ở vị trí tạm trữ"
								: preset === "expired"
									? "Không có lô hết hạn nào còn tồn"
									: "Không có lô nào khớp bộ lọc"
				}
			/>
		</div>
	);
}
