import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { BoxesIcon, LayoutGridIcon, WarehouseIcon } from "lucide-react";
import { PageHeader } from "#/components/common/page-header";
import { requirePermission } from "#/features/auth/guards";

export const Route = createFileRoute("/_adminLayout/warehouses")({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "WAREHOUSE_VIEW"),
	component: WarehouseLayout,
});

const tabs = [
	{ to: "/warehouses", label: "Kho", icon: WarehouseIcon, exact: true },
	{ to: "/warehouses/zones", label: "Khu vực", icon: LayoutGridIcon },
	{ to: "/warehouses/bins", label: "Vị trí", icon: BoxesIcon },
] as const;

function WarehouseLayout() {
	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Kho bãi"
				description="Kho → khu vực → vị trí. Vị trí là nơi hàng được cất và chọn khi lập phiếu kho."
			/>
			<nav className="flex gap-1 overflow-x-auto border-b">
				{tabs.map((tab) => (
					<Link
						key={tab.to}
						to={tab.to}
						activeOptions={{
							exact: "exact" in tab && tab.exact,
							includeSearch: false,
						}}
						className="-mb-px flex items-center gap-2 border-b-2 border-transparent px-3 py-2 text-sm whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground"
						activeProps={{ className: "border-primary! text-foreground!" }}
					>
						<tab.icon className="size-4" />
						{tab.label}
					</Link>
				))}
			</nav>
			<Outlet />
		</div>
	);
}
