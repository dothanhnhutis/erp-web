import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import type * as z from "zod";
import type { Vendor } from "#/api/vendor-api";
import {
	copyAction,
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { FilterSelect } from "#/components/common/filter-select";
import { PageHeader } from "#/components/common/page-header";
import { SearchInput } from "#/components/common/search-input";
import { ActiveBadge } from "#/components/common/status-badge";
import { Button } from "#/components/ui/button";
import { requirePermission } from "#/features/auth/guards";
import { Can } from "#/features/auth/permissions";
import { CreateVendorDialog } from "#/features/vendors/components/create-vendor-dialog";
import { vendorsListQueryOptions } from "#/features/vendors/queries";
import { useDialogState } from "#/hooks/use-dialog-state";
import {
	activeFilterOptions,
	activeSearchSchema,
	listSearchSchema,
	listSearchSetters,
	toActiveFilter,
} from "#/lib/list-search";

const searchSchema = listSearchSchema.extend({ active: activeSearchSchema });
type Search = z.infer<typeof searchSchema>;

const toQuery = ({ active, ...search }: Search) => ({
	...search,
	is_active: toActiveFilter(active),
});

export const Route = createFileRoute("/_adminLayout/vendors/")({
	validateSearch: searchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "VENDOR_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchQuery(
			vendorsListQueryOptions(toQuery(deps)),
		);
	},
	component: VendorsPage,
});

const col = createDataTableColumns<Vendor>();
const columns = col.columns([
	col.accessor("code", {
		enableSorting: true,
		meta: { className: "font-mono text-xs" },
		header: "Mã",
		cell: ({ row: { original: v } }) => v.code,
	}),
	col.accessor("name", {
		enableSorting: true,
		header: "Tên nhà cung cấp",
		cell: ({ row: { original: v } }) => (
			<div className="min-w-0">
				<div className="truncate">{v.name}</div>
				{v.alias && (
					<div className="truncate text-xs text-muted-foreground">
						{v.alias}
					</div>
				)}
			</div>
		),
	}),
	col.display({
		id: "tax_code",
		meta: { className: "text-muted-foreground" },
		header: "MST",
		cell: ({ row: { original: v } }) => v.tax_code ?? "—",
	}),
	col.display({
		id: "contact",
		meta: { className: "text-muted-foreground" },
		header: "Liên hệ",
		cell: ({ row: { original: v } }) =>
			v.phone || v.email ? (
				<div className="text-xs">
					{v.phone && <div>{v.phone}</div>}
					{v.email && <div>{v.email}</div>}
				</div>
			) : (
				"—"
			),
	}),
	col.display({
		id: "status",
		header: "Trạng thái",
		cell: ({ row: { original: v } }) => <ActiveBadge active={v.is_active} />,
	}),
]);

function VendorsPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const dialog = useDialogState<never>();
	const list = useQuery(vendorsListQueryOptions(toQuery(search)));

	const { setSearch, setFilter } = listSearchSetters<Search>(navigate);

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Nhà cung cấp"
				description="Thông tin NCC và danh sách hàng mỗi NCC cung cấp."
				actions={
					<Can perm="VENDOR_CREATE">
						<Button onClick={dialog.openCreate}>
							<PlusIcon />
							Thêm nhà cung cấp
						</Button>
					</Can>
				}
			/>

			<div className="flex flex-wrap items-center gap-2">
				<SearchInput
					className="w-full sm:w-80"
					value={search.q}
					onChange={(q) => setFilter({ q })}
					placeholder="Tìm theo mã, tên, MST, SĐT, email..."
				/>
				<FilterSelect
					value={search.active}
					onChange={(active) => setFilter({ active })}
					options={activeFilterOptions}
					allLabel="Tất cả trạng thái"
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
					to: "/vendors/$vendorId",
					params: { vendorId: v.id },
				})}
				rowActions={(v) => [copyAction("mã NCC", v.code)]}
				emptyMessage={
					search.q || search.active
						? "Không có nhà cung cấp nào khớp bộ lọc"
						: "Chưa có nhà cung cấp nào"
				}
			/>

			<CreateVendorDialog
				key={dialog.key}
				open={dialog.open}
				onOpenChange={dialog.onOpenChange}
			/>
		</div>
	);
}
