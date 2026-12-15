import { createFileRoute, Outlet } from "@tanstack/react-router";
import { useEffect } from "react";
import { AppSidebar } from "#/components/app-sidebar";
import NavHeader from "#/components/nav-header";
import {
	SidebarInset,
	SidebarProvider,
	useSidebar,
} from "#/components/ui/sidebar";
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
			<CloseMobileSidebarOnLink />
			<SidebarInset className="min-w-0">
				<NavHeader />

				<div className="w-full min-w-0">
					<Outlet />
				</div>
			</SidebarInset>
		</SidebarProvider>
	);
}

function CloseMobileSidebarOnLink() {
	const { isMobile, openMobile, setOpenMobile } = useSidebar();
	useEffect(() => {
		if (!isMobile || !openMobile) return;
		const onClick = (e: MouseEvent) => {
			const target = e.target as Element | null;
			if (target?.closest('[data-mobile="true"] a[href]')) setOpenMobile(false);
		};
		document.addEventListener("click", onClick);
		return () => document.removeEventListener("click", onClick);
	}, [isMobile, openMobile, setOpenMobile]);
	return null;
}
