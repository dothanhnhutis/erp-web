import { createFileRoute } from "@tanstack/react-router";
import { requirePermission } from "#/features/auth/guards";
import { UserDetailView } from "#/features/users/components/user-detail";
import { userDetailQueryOptions } from "#/features/users/queries";

export const Route = createFileRoute("/_adminLayout/users/$userId/")({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "USER_VIEW"),
	// await: id sai / user đã xoá → 404 hiển thị bởi RouteError
	loader: ({ context, params }) =>
		context.queryClient.ensureQueryData(userDetailQueryOptions(params.userId)),
	component: RouteComponent,
});

function RouteComponent() {
	const { userId } = Route.useParams();
	return <UserDetailView userId={userId} />;
}
