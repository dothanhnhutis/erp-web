import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { HomeIcon } from "lucide-react";
import { getHomePath } from "#/config/navigation";
import { requireAuth } from "#/features/auth/guards";
import { NavBreadcrumbs, useBreadcrumbs } from "#/components/nav-header";
import { ThemeToggle } from "#/components/common/theme-toggle";
import { NotificationBell } from "#/features/notifications/components/notification-bell";
import { buttonVariants } from "#/components/ui/button";
import { Separator } from "#/components/ui/separator";
import { cn } from "#/lib/utils";

export const Route = createFileRoute("/_userLayout")({
  beforeLoad: async ({ context, location }) => {
    const user = await requireAuth(context.queryClient, location);

    return { user };
  },
  component: RouteComponent,
});

function RouteComponent() {
  const breadcrumbs = useBreadcrumbs();
  const { user } = Route.useRouteContext();

  return (
    <div>
      <header className="sticky top-0 z-40 flex h-16 shrink-0 items-center gap-2 bg-background/80 backdrop-blur-md">
        <div className="flex items-center gap-2 px-4">
          <Link
            to={getHomePath(user)}
            className={cn(
              buttonVariants({ variant: "ghost", size: "icon-lg" }),
            )}
          >
            <HomeIcon />
          </Link>
          <Separator
            orientation="vertical"
            className="mr-2 data-[orientation=vertical]:h-4"
          />
          <NavBreadcrumbs items={breadcrumbs} />
        </div>
        <div className="ml-auto flex items-center gap-2 px-4">
          <ThemeToggle />
          <NotificationBell />
        </div>
      </header>
      <Outlet />
    </div>
  );
}
