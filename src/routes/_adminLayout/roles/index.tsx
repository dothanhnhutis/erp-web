import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import * as z from "zod";
import type { RoleSummary } from "#/api/role-api";
import {
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { FilterSelect } from "#/components/common/filter-select";
import { PageHeader } from "#/components/common/page-header";
import { SearchInput } from "#/components/common/search-input";
import { StatusBadge } from "#/components/common/status-badge";
import { Badge } from "#/components/ui/badge";
import { buttonVariants } from "#/components/ui/button";
import { requirePermission } from "#/features/auth/guards";
import { Can } from "#/features/auth/permissions";
import { roleStatusMap, roleStatusOptions } from "#/features/roles/constants";
import { rolesListQueryOptions } from "#/features/roles/queries";
import { formatDate } from "#/lib/format";
import { listSearchSchema, listSearchSetters } from "#/lib/list-search";

const rolesSearchSchema = listSearchSchema.extend({
	status: z.enum(["ACTIVE", "DEACTIVATED"]).optional().catch(undefined),
});

type RolesSearch = z.infer<typeof rolesSearchSchema>;

export const Route = createFileRoute("/_adminLayout/roles/")({
	validateSearch: rolesSearchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "ROLE_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchQuery(rolesListQueryOptions(deps));
	},
	component: RolesPage,
});

const col = createDataTableColumns<RoleSummary>();
const columns = col.columns([
	col.accessor("name", {
		enableSorting: true,
		header: "Vai trò",
		cell: ({ row: { original: role } }) => (
			<div className="min-w-0">
				<div className="flex items-center gap-2 font-medium">
					{role.name}
					{role.is_system && <Badge variant="outline">Hệ thống</Badge>}
				</div>
				{role.description && (
					<div className="line-clamp-1 max-w-md text-xs text-muted-foreground">
						{role.description}
					</div>
				)}
			</div>
		),
	}),
	col.accessor("status", {
		enableSorting: true,
		header: "Trạng thái",
		cell: ({ row: { original: role } }) => (
			<StatusBadge status={role.status} map={roleStatusMap} />
		),
	}),
	col.accessor("permission_count", {
		enableSorting: true,
		meta: { className: "tabular-nums" },
		header: "Số quyền",
		cell: ({ row: { original: role } }) => role.permission_count,
	}),
	col.accessor("user_count", {
		enableSorting: true,
		meta: { className: "tabular-nums" },
		header: "Người dùng",
		cell: ({ row: { original: role } }) => role.user_count,
	}),
	col.accessor("updated_at", {
		enableSorting: true,
		meta: { className: "whitespace-nowrap text-muted-foreground" },
		header: "Cập nhật",
		cell: ({ row: { original: role } }) => formatDate(role.updated_at),
	}),
]);

function RolesPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const roles = useQuery(rolesListQueryOptions(search));

	const { setSearch, setFilter } = listSearchSetters<RolesSearch>(navigate);

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Vai trò"
				description="Mỗi vai trò là một tập quyền. Người dùng có quyền của mọi vai trò được gán."
				actions={
					<Can perm="ROLE_CREATE">
						<Link to="/roles/new" className={buttonVariants()}>
							<PlusIcon />
							Thêm vai trò
						</Link>
					</Can>
				}
			/>

			<div className="flex flex-wrap items-center gap-2">
				<SearchInput
					className="w-full sm:w-72"
					value={search.q}
					onChange={(q) => setFilter({ q })}
					placeholder="Tìm theo tên vai trò..."
				/>
				<FilterSelect
					value={search.status}
					onChange={(status) => setFilter({ status })}
					options={roleStatusOptions}
					allLabel="Tất cả trạng thái"
				/>
			</div>

			<DataTable
				mobileCards
				columns={columns}
				data={roles.data?.items}
				getRowId={(role) => role.id}
				isLoading={roles.isPending}
				isFetching={roles.isFetching}
				error={roles.error}
				onRetry={() => roles.refetch()}
				pagination={roles.data?.pagination}
				sort={search.sort}
				onSortChange={(sort) => setSearch({ sort })}
				onPageChange={(page) => setSearch({ page })}
				onPageSizeChange={(page_size) =>
					setSearch({ page_size, page: undefined })
				}
				rowLink={(role) => ({
					to: "/roles/$roleId",
					params: { roleId: role.id },
				})}
				emptyMessage={
					search.q || search.status
						? "Không có vai trò nào khớp bộ lọc"
						: "Chưa có vai trò nào"
				}
			/>
		</div>
	);
}
