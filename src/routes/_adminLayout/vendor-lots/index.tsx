import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { FileCheck2Icon, PlusIcon } from "lucide-react";
import type * as z from "zod";
import type { VendorLot } from "#/api/vendor-lot-api";
import {
	copyAction,
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { FilterSelect } from "#/components/common/filter-select";
import { PageHeader } from "#/components/common/page-header";
import { SearchInput } from "#/components/common/search-input";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { requirePermission } from "#/features/auth/guards";
import { Can, usePermission } from "#/features/auth/permissions";
import { ItemFilter } from "#/features/items/components/item-filter";
import { VendorLotDialog } from "#/features/vendor-lots/components/vendor-lot-dialog";
import { vendorLotsListQueryOptions } from "#/features/vendor-lots/queries";
import { VendorFilter } from "#/features/vendors/components/vendor-filter";
import { useDialogState } from "#/hooks/use-dialog-state";
import { formatDate } from "#/lib/format";
import {
	boolFilterSchema,
	idSearchSchema,
	listSearchSchema,
	listSearchSetters,
	toBoolFilter,
} from "#/lib/list-search";
import { formatPartialDate } from "#/lib/partial-date";
import { cn } from "#/lib/utils";

const searchSchema = listSearchSchema.extend({
	item_id: idSearchSchema,
	vendor_id: idSearchSchema,
	has_coa: boolFilterSchema,
	expired: boolFilterSchema,
});
type Search = z.infer<typeof searchSchema>;

const toQuery = ({ has_coa, expired, ...search }: Search) => ({
	...search,
	has_coa: toBoolFilter(has_coa),
	expired: toBoolFilter(expired),
});

export const Route = createFileRoute("/_adminLayout/vendor-lots/")({
	validateSearch: searchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchQuery(
			vendorLotsListQueryOptions(toQuery(deps)),
		);
	},
	component: VendorLotsPage,
});

const col = createDataTableColumns<VendorLot>();
const columns = col.columns([
	col.accessor("vendor_lot_code", {
		header: "Số lô NCC",
		enableSorting: true,
		meta: { className: "font-mono text-sm" },
	}),
	col.accessor((v) => v.item.code, {
		id: "item_code",
		header: "Hàng hoá",
		enableSorting: true,
		cell: ({ row: { original: v } }) => (
			<div className="min-w-0">
				<div className="truncate">{v.item.name}</div>
				<div className="font-mono text-xs text-muted-foreground">
					{v.item.code}
				</div>
			</div>
		),
	}),
	col.display({
		id: "vendor",
		header: "NCC / nhà sản xuất / xuất xứ",
		cell: ({ row: { original: v } }) => (
			<div className="min-w-0 text-sm">
				<div className="truncate">
					{v.vendor ? (
						v.vendor.code
					) : (
						<span className="text-muted-foreground">Mua lẻ</span>
					)}
				</div>
				{(v.manufacturer || v.origin) && (
					<div className="truncate text-xs text-muted-foreground">
						{[v.manufacturer, v.origin].filter(Boolean).join(" · ")}
					</div>
				)}
			</div>
		),
	}),
	col.display({
		id: "mfg_date",
		header: "NSX",
		meta: { className: "whitespace-nowrap text-muted-foreground" },
		cell: ({ row: { original: v } }) => formatPartialDate(v.mfg_date),
	}),
	col.accessor("expiry_date", {
		header: "Hạn dùng",
		enableSorting: true,
		meta: { className: "whitespace-nowrap" },
		cell: ({ row: { original: v } }) => (
			<span className={cn(v.is_expired && "font-medium text-destructive")}>
				{formatPartialDate(v.expiry_date)}
				{v.is_expired && " (hết hạn)"}
			</span>
		),
	}),
	col.display({
		id: "coa",
		header: "COA",
		cell: ({ row: { original: v } }) =>
			v.coa ? (
				<Badge variant="outline" className="gap-1">
					<FileCheck2Icon />
					Có
				</Badge>
			) : (
				<span className="text-xs text-muted-foreground">Chưa có</span>
			),
	}),
	col.accessor("lot_count", {
		header: "Lô nội bộ",
		meta: {
			className: "tabular-nums text-right",
			headerClassName: "text-right",
		},
	}),
	col.accessor("created_at", {
		header: "Ngày tạo",
		enableSorting: true,
		meta: { className: "whitespace-nowrap text-muted-foreground" },
		cell: ({ getValue }) => formatDate(getValue()),
	}),
]);

const hasOptions = [
	{ value: "true", label: "Có COA" },
	{ value: "false", label: "Chưa có COA" },
] as const;
const expiredOptions = [
	{ value: "true", label: "Đã hết hạn" },
	{ value: "false", label: "Còn hạn" },
] as const;

function VendorLotsPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const dialog = useDialogState<never>();
	const canViewVendors = usePermission("VENDOR_VIEW");
	const list = useQuery(vendorLotsListQueryOptions(toQuery(search)));

	const { setSearch, setFilter } = listSearchSetters<Search>(navigate);
	const filtered =
		search.q ||
		search.item_id ||
		search.vendor_id ||
		search.has_coa ||
		search.expired;

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Lô nhà cung cấp"
				description="Số lô của NCC / nhà sản xuất kèm NSX, hạn dùng và COA. Gắn vào lô nội bộ khi nhập kho."
				actions={
					<Can perm="LOT_UPDATE">
						<Button onClick={dialog.openCreate}>
							<PlusIcon />
							Khai báo lô NCC
						</Button>
					</Can>
				}
			/>

			<div className="flex flex-wrap items-center gap-2">
				<SearchInput
					className="w-full sm:w-72"
					value={search.q}
					onChange={(q) => setFilter({ q })}
					placeholder="Tìm số lô, nhà SX, hàng hoá..."
				/>
				<ItemFilter
					value={search.item_id}
					onChange={(item_id) => setFilter({ item_id })}
				/>
				{canViewVendors && (
					<VendorFilter
						value={search.vendor_id}
						onChange={(vendor_id) => setFilter({ vendor_id })}
					/>
				)}
				<FilterSelect
					value={search.has_coa}
					onChange={(has_coa) => setFilter({ has_coa })}
					options={hasOptions}
					allLabel="COA: tất cả"
				/>
				<FilterSelect
					value={search.expired}
					onChange={(expired) => setFilter({ expired })}
					options={expiredOptions}
					allLabel="Hạn dùng: tất cả"
				/>
			</div>

			<DataTable
				mobileCards
				columns={columns}
				data={list.data?.items}
				getRowId={(v) => v.id}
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
				rowLink={(v) => ({
					to: "/vendor-lots/$vendorLotId",
					params: { vendorLotId: v.id },
				})}
				rowActions={(v) => [copyAction("mã lô NCC", v.vendor_lot_code)]}
				emptyMessage={
					filtered
						? "Không có lô NCC nào khớp bộ lọc"
						: "Chưa khai báo lô NCC nào"
				}
			/>

			<VendorLotDialog
				key={dialog.key}
				open={dialog.open}
				onOpenChange={dialog.onOpenChange}
			/>
		</div>
	);
}
