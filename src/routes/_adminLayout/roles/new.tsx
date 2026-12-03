import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "#/components/common/page-header";
import { requirePermission } from "#/features/auth/guards";
import { RoleForm } from "#/features/roles/components/role-form";
import { permissionsQueryOptions } from "#/features/roles/queries";

export const Route = createFileRoute("/_adminLayout/roles/new")({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "ROLE_CREATE"),
	loader: ({ context }) => {
		void context.queryClient.prefetchQuery(permissionsQueryOptions);
	},
	component: NewRolePage,
});

function NewRolePage() {
	return (
		<div className="mx-auto w-full max-w-4xl space-y-6 p-4 md:p-6">
			<PageHeader
				back={{ to: "/roles", label: "Vai trò" }}
				title="Thêm vai trò"
				description="Chỉ cấp được những quyền mà bạn đang có."
			/>
			<RoleForm />
		</div>
	);
}
