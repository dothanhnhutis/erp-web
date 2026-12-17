import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import type * as z from "zod";
import type { Customer } from "#/api/customer-api";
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
import { CreateCustomerDialog } from "#/features/customers/components/create-customer-dialog";
import { customerListQueryOptions } from "#/features/customers/queries";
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

export const Route = createFileRoute("/_adminLayout/customers/")({
	validateSearch: searchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "CUSTOMER_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchQuery(
			customerListQueryOptions(toQuery(deps)),
		);
	},
	component: CustomersPage,
});

const col = createDataTableColumns<Customer>();
const columns = col.columns([
	col.accessor("code", {
		enableSorting: true,
		meta: { className: "font-mono text-xs" },
		header: "Mã",
		cell: ({ row: { original: v } }) => v.code,
	}),
	col.accessor("name", {
		enableSorting: true,
		header: "Tên khách hàng",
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
			v.contact_name || v.phone || v.email ? (
				<div className="text-xs">
					{v.contact_name && <div>{v.contact_name}</div>}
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

function CustomersPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const dialog = useDialogState<never>();
	const list = useQuery(customerListQueryOptions(toQuery(search)));

	const { setSearch, setFilter } = listSearchSetters<Search>(navigate);

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Khách hàng"
				description="Thông tin liên hệ, hạn thanh toán và địa chỉ giao của khách mua hàng."
				actions={
					<Can perm="CUSTOMER_CREATE">
						<Button onClick={dialog.openCreate}>
							<PlusIcon />
							Thêm khách hàng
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
					to: "/customers/$customerId",
					params: { customerId: v.id },
				})}
				rowActions={(v) => [copyAction("mã khách hàng", v.code)]}
				emptyMessage={
					search.q || search.active
						? "Không có khách hàng nào khớp bộ lọc"
						: "Chưa có khách hàng nào"
				}
			/>

			<CreateCustomerDialog
				key={dialog.key}
				open={dialog.open}
				onOpenChange={dialog.onOpenChange}
			/>
		</div>
	);
}
