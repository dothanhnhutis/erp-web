import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { PowerIcon, PowerOffIcon, Trash2Icon } from "lucide-react";
import React from "react";
import { ConfirmDialog } from "#/components/common/confirm-dialog";
import { PageHeader } from "#/components/common/page-header";
import { StatusBadge } from "#/components/common/status-badge";
import { Badge } from "#/components/ui/badge";
import { Button } from "#/components/ui/button";
import { toast } from "#/components/ui/toast";
import { requirePermission } from "#/features/auth/guards";
import { usePermission } from "#/features/auth/permissions";
import { RoleForm } from "#/features/roles/components/role-form";
import { roleStatusMap } from "#/features/roles/constants";
import { useDeleteRole, useUpdateRole } from "#/features/roles/hooks";
import {
	permissionsQueryOptions,
	roleDetailQueryOptions,
} from "#/features/roles/queries";
import { getErrorMessage } from "#/lib/form-errors";

export const Route = createFileRoute("/_adminLayout/roles/$roleId")({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "ROLE_VIEW"),
	loader: async ({ context, params }) => {
		void context.queryClient.prefetchQuery(permissionsQueryOptions);
		await context.queryClient.ensureQueryData(
			roleDetailQueryOptions(params.roleId),
		);
	},
	component: RoleDetailPage,
});

function RoleDetailPage() {
	const { roleId } = Route.useParams();
	const navigate = useNavigate();
	const { data: role } = useSuspenseQuery(roleDetailQueryOptions(roleId));
	const canDelete = usePermission("ROLE_DELETE");
	const canUpdate = usePermission("ROLE_UPDATE");
	const remove = useDeleteRole();
	const update = useUpdateRole(role.id);
	const [confirmDelete, setConfirmDelete] = React.useState(false);
	const [confirmToggle, setConfirmToggle] = React.useState(false);
	const isActive = role.status === "ACTIVE";

	// BE từ chối xoá vai trò hệ thống hoặc vai trò còn người dùng (409)
	const deleteBlockedReason = role.is_system
		? "Vai trò hệ thống không xoá được"
		: role.user_count > 0
			? `Còn ${role.user_count} người dùng đang được gán vai trò này`
			: undefined;

	return (
		<div className="mx-auto w-full max-w-4xl space-y-6 p-4 md:p-6">
			<PageHeader
				crumb={role.name}
				back={{ to: "/roles", label: "Vai trò" }}
				title={
					<span className="flex flex-wrap items-center gap-3">
						{role.name}
						{role.is_system && <Badge variant="outline">Hệ thống</Badge>}
						<StatusBadge status={role.status} map={roleStatusMap} />
					</span>
				}
				description={`${role.permission_count} quyền · ${role.user_count} người dùng`}
				actions={
					<>
						{/* Vai trò hệ thống luôn hoạt động */}
						{canUpdate && !role.is_system && (
							<Button variant="outline" onClick={() => setConfirmToggle(true)}>
								{isActive ? <PowerOffIcon /> : <PowerIcon />}
								{isActive ? "Vô hiệu hoá" : "Kích hoạt lại"}
							</Button>
						)}
						{canDelete && (
							<Button
								variant="destructive"
								disabled={!!deleteBlockedReason}
								title={deleteBlockedReason}
								onClick={() => setConfirmDelete(true)}
							>
								<Trash2Icon />
								Xoá vai trò
							</Button>
						)}
					</>
				}
			/>

			{/* key: nạp lại form sau khi lưu (updated_at đổi) */}
			<RoleForm key={role.updated_at} role={role} />

			<ConfirmDialog
				open={confirmToggle}
				onOpenChange={setConfirmToggle}
				title={
					isActive
						? `Vô hiệu hoá vai trò "${role.name}"?`
						: `Kích hoạt lại vai trò "${role.name}"?`
				}
				description={
					isActive
						? `${role.user_count} người đang giữ vai trò này sẽ mất các quyền của nó ngay. Vai trò không gán được cho người khác cho đến khi kích hoạt lại.`
						: "Người đang giữ vai trò này sẽ có lại các quyền của nó ngay."
				}
				confirmLabel={isActive ? "Vô hiệu hoá" : "Kích hoạt lại"}
				destructive={isActive}
				onConfirm={async () => {
					try {
						await update.mutateAsync({
							status: isActive ? "DEACTIVATED" : "ACTIVE",
						});
						toast.add({
							type: "success",
							title: isActive
								? "Đã vô hiệu hoá vai trò"
								: "Đã kích hoạt lại vai trò",
						});
					} catch (error) {
						toast.add({ type: "error", title: getErrorMessage(error) });
						throw error;
					}
				}}
			/>

			<ConfirmDialog
				open={confirmDelete}
				onOpenChange={setConfirmDelete}
				title={`Xoá vai trò "${role.name}"?`}
				description="Thao tác này không hoàn tác được."
				confirmLabel="Xoá vai trò"
				destructive
				onConfirm={async () => {
					try {
						await remove.mutateAsync(role.id);
						toast.add({ type: "success", title: "Đã xoá vai trò" });
						await navigate({ to: "/roles", replace: true });
					} catch (error) {
						toast.add({ type: "error", title: getErrorMessage(error) });
						throw error;
					}
				}}
			/>
		</div>
	);
}
