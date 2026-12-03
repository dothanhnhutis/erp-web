import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AppSidebar } from "#/components/app-sidebar";
import NavHeader from "#/components/nav-header";
import { SidebarInset, SidebarProvider } from "#/components/ui/sidebar";
import { requireAuth } from "#/features/auth/guards";

export const Route = createFileRoute("/_adminLayout")({
	beforeLoad: async ({ context, location }) => {
		const user = await requireAuth(context.queryClient, location);

		return { user };
	},
	component: RouteComponent,
});

function RouteComponent() {
	return (
		<SidebarProvider>
			<AppSidebar />
			<SidebarInset>
				<NavHeader />

				<div className="container">
					<Outlet />
				</div>
			</SidebarInset>
		</SidebarProvider>
	);
}
