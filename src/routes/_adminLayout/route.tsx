import { createFileRoute, Outlet } from "@tanstack/react-router";
import { AppSidebar } from "#/components/app-sidebar";
import { requireAuth } from "#/components/feature/auth/guards";
import NavHeader from "#/components/nav-header";
import { SidebarInset, SidebarProvider } from "#/components/ui/sidebar";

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
