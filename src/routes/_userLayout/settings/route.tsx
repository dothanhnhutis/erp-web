import {
	createFileRoute,
	Link,
	Outlet,
	useRouterState,
} from "@tanstack/react-router";
import {
	BellIcon,
	MonitorSmartphoneIcon,
	PaletteIcon,
	UserIcon,
} from "lucide-react";
import { useEffect, useRef } from "react";
import { cn } from "#/lib/utils";

export const Route = createFileRoute("/_userLayout/settings")({
	component: SettingsLayout,
});

const tabs = [
	{ to: "/settings", label: "Tài khoản", icon: UserIcon, exact: true },
	{
		to: "/settings/sessions",
		label: "Phiên đăng nhập",
		icon: MonitorSmartphoneIcon,
	},
	{ to: "/settings/notification", label: "Thông báo", icon: BellIcon },
	{ to: "/settings/appearance", label: "Giao diện", icon: PaletteIcon },
] as const;

function SettingsLayout() {
	const nav = useRef<HTMLElement>(null);
	const pathname = useRouterState({ select: (s) => s.location.pathname });
	// Màn hình hẹp: thanh tab cuộn ngang → đưa tab đang mở vào tầm nhìn
	// biome-ignore lint/correctness/useExhaustiveDependencies: chạy lại khi đổi trang
	useEffect(() => {
		nav.current
			?.querySelector('[data-status="active"]')
			?.scrollIntoView({ block: "nearest", inline: "center" });
	}, [pathname]);

	return (
		<div className="mx-auto w-full max-w-3xl space-y-6 p-4 md:p-6">
			<div>
				<h1 className="text-2xl font-bold">Cài đặt</h1>
				<p className="text-sm text-muted-foreground">
					Quản lý tài khoản, bảo mật, thông báo và giao diện của bạn.
				</p>
			</div>
			{/* Đường kẻ dưới vẽ bằng inset shadow (nằm dưới viền tab) thay cho border + -mb-px: tab không
			    tràn khỏi khung nên không hiện thanh cuộn dọc; cuộn ngang trên màn hẹp vẫn được nhưng ẩn thanh cuộn */}
			<nav
				ref={nav}
				className="flex gap-1 overflow-x-auto overflow-y-hidden shadow-[inset_0_-1px_0_var(--border)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
			>
				{tabs.map((tab) => (
					<Link
						key={tab.to}
						to={tab.to}
						activeOptions={{ exact: "exact" in tab && tab.exact }}
						className={cn(
							"flex items-center gap-2 border-b-2 border-transparent px-3 py-2 text-sm whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground",
						)}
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
