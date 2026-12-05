import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { PlusIcon } from "lucide-react";
import React from "react";
import * as z from "zod";
import type { UserDetail } from "#/api/user-api";
import {
	createDataTableColumns,
	DataTable,
} from "#/components/common/data-table";
import { FilterSelect } from "#/components/common/filter-select";
import { PageHeader } from "#/components/common/page-header";
import { SearchInput } from "#/components/common/search-input";
import { StatusBadge } from "#/components/common/status-badge";
import { UserIdentity } from "#/components/common/user-identity";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { requirePermission } from "#/features/auth/guards";
import { Can, usePermission } from "#/features/auth/permissions";
import { activeRolesQueryOptions } from "#/features/roles/queries";
import { CreateUserDialog } from "#/features/users/components/create-user-dialog";
import { userStatusMap, userStatusOptions } from "#/features/users/constants";
import { usersListQueryOptions } from "#/features/users/queries";
import { formatDate } from "#/lib/format";
import { listSearchSchema, listSearchSetters } from "#/lib/list-search";

const usersSearchSchema = listSearchSchema.extend({
	status: z
		.enum(["ACTIVE", "DEACTIVATED", "PENDING_PASSWORD"])
		.optional()
		.catch(undefined),
	role_id: z.uuid().optional().catch(undefined),
});

type UsersSearch = z.infer<typeof usersSearchSchema>;

export const Route = createFileRoute("/_adminLayout/users/")({
	validateSearch: usersSearchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "USER_VIEW"),
	loaderDeps: ({ search }) => search,
	// Không await: trang hiện ngay với skeleton / dữ liệu cũ khi đổi bộ lọc
	loader: ({ context, deps }) => {
		void context.queryClient.prefetchQuery(usersListQueryOptions(deps));
	},
	component: UsersPage,
});

const MAX_ROLE_BADGES = 2;

const col = createDataTableColumns<UserDetail>();
const columns = col.columns([
	col.accessor("email", {
		enableSorting: true,
		header: "Người dùng",
		cell: ({ row: { original: user } }) => <UserIdentity user={user} />,
	}),
	col.display({
		id: "roles",
		header: "Vai trò",
		cell: ({ row: { original: user } }) =>
			user.roles.length === 0 ? (
				<span className="text-muted-foreground">—</span>
			) : (
				<div className="flex flex-wrap gap-1">
					{user.roles.slice(0, MAX_ROLE_BADGES).map((role) => (
						<Badge key={role.id} variant="outline">
							{role.name}
						</Badge>
					))}
					{user.roles.length > MAX_ROLE_BADGES && (
						<Badge variant="secondary">
							+{user.roles.length - MAX_ROLE_BADGES}
						</Badge>
					)}
				</div>
			),
	}),
	col.accessor("status", {
		enableSorting: true,
		header: "Trạng thái",
		cell: ({ row: { original: user } }) => (
			<StatusBadge status={user.status} map={userStatusMap} />
		),
	}),
	col.accessor("created_at", {
		enableSorting: true,
		meta: { className: "whitespace-nowrap text-muted-foreground" },
		header: "Ngày tạo",
		cell: ({ row: { original: user } }) => formatDate(user.created_at),
	}),
]);

function UsersPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const [creating, setCreating] = React.useState(false);

	const users = useQuery(usersListQueryOptions(search));
	const canViewRoles = usePermission("ROLE_VIEW");
	const roles = useQuery({ ...activeRolesQueryOptions, enabled: canViewRoles });

	const { setSearch, setFilter } = listSearchSetters<UsersSearch>(navigate);

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Người dùng"
				description="Quản lý tài khoản, vai trò và trạng thái đăng nhập."
				actions={
					<Can perm="USER_CREATE">
						<Button onClick={() => setCreating(true)}>
							<PlusIcon />
							Thêm người dùng
						</Button>
					</Can>
				}
			/>

			<div className="flex flex-wrap items-center gap-2">
				<SearchInput
					className="w-full sm:w-72"
					value={search.q}
					onChange={(q) => setFilter({ q })}
					placeholder="Tìm theo email hoặc tên..."
				/>
				<FilterSelect
					value={search.status}
					onChange={(status) => setFilter({ status })}
					options={userStatusOptions}
					allLabel="Tất cả trạng thái"
				/>
				{canViewRoles && (
					<FilterSelect
						value={search.role_id}
						onChange={(role_id) => setFilter({ role_id })}
						options={(roles.data ?? []).map((r) => ({
							value: r.id,
							label: r.name,
						}))}
						allLabel="Tất cả vai trò"
						className="w-52"
					/>
				)}
			</div>

			<DataTable
				mobileCards
				columns={columns}
				data={users.data?.items}
				getRowId={(user) => user.id}
				isLoading={users.isPending}
				isFetching={users.isFetching}
				error={users.error}
				onRetry={() => users.refetch()}
				pagination={users.data?.pagination}
				sort={search.sort}
				onSortChange={(sort) => setSearch({ sort })}
				onPageChange={(page) => setSearch({ page })}
				onPageSizeChange={(page_size) =>
					setSearch({ page_size, page: undefined })
				}
				rowLink={(user) => ({
					to: "/users/$userId",
					params: { userId: user.id },
				})}
				emptyMessage={
					search.q || search.status || search.role_id
						? "Không có người dùng nào khớp bộ lọc"
						: "Chưa có người dùng nào"
				}
			/>

			<CreateUserDialog open={creating} onOpenChange={setCreating} />
		</div>
	);
}
