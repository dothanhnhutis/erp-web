import { Link, useLocation } from "@tanstack/react-router";
import { Fragment, useMemo } from "react";
import { ThemeToggle } from "#/components/common/theme-toggle";
import {
	type NavSideBar,
	type NavSiderBarItem,
	navMain,
} from "#/config/navigation";
import { NotificationBell } from "#/features/notifications/components/notification-bell";
import { useDocCrumb } from "#/hooks/use-doc-crumb";
import {
	Breadcrumb,
	BreadcrumbItem,
	BreadcrumbLink,
	BreadcrumbList,
	BreadcrumbPage,
	BreadcrumbSeparator,
} from "./ui/breadcrumb";
import { Separator } from "./ui/separator";
import { SidebarTrigger } from "./ui/sidebar";

type NavBreadcrumb =
	| { type: "link"; className?: string; label: string; url: string }
	| { type: "page"; className?: string; label: string }
	| { type: "text"; className?: string; label: string }
	| { type: "separator"; className?: string };

type NavEntry = { url: string; label: string; group?: string };

const flattenNav = (
	items: (NavSideBar | NavSiderBarItem)[],
	group?: string,
): NavEntry[] =>
	items.flatMap((item) => [
		...(item.url ? [{ url: item.url, label: item.title, group }] : []),
		...("items" in item && item.items
			? flattenNav(item.items, item.title)
			: []),
	]);

const navEntries: NavEntry[] = [
	...flattenNav(navMain),
	{ url: "/settings/appearance", label: "Giao diện", group: "Cài đặt" },
	{ url: "/notifications", label: "Thông báo" },
].sort((a, b) => b.url.length - a.url.length);

const subPageLabels: Record<string, string> = {
	new: "Tạo mới",
	recall: "Thu hồi",
	statement: "Đối chiếu công nợ",
	"delivery-note": "Phiếu giao hàng",
	zones: "Khu vực",
	bins: "Vị trí",
};

const addNewUrls = new Set(["/roles", "/items", "/boms", "/production-orders"]);

const idLabels: Record<string, (id: string) => string> = {
	"/inventory-periods": (id) => `Kỳ ${id.slice(5, 7)}/${id.slice(0, 4)}`,
};

const fromSegments = (path: string): NavBreadcrumb[] =>
	path
		.split("/")
		.filter(Boolean)
		.map((segment, i, segments) => ({
			type: "link",
			label: decodeURIComponent(segment),
			url: `/${segments.slice(0, i + 1).join("/")}`,
		}));

const subPageLabel = (url: string, segment: string) =>
	segment === "new" && addNewUrls.has(url)
		? "Thêm mới"
		: subPageLabels[segment];

export const breadcrumbsFor = (path: string): NavBreadcrumb[] => {
	const entry = navEntries.find(
		(e) => path === e.url || path.startsWith(`${e.url}/`),
	);
	if (!entry) return fromSegments(path);

	const rest = path.slice(entry.url.length).split("/").filter(Boolean);
	const crumbs: NavBreadcrumb[] = [
		...(entry.group ? [{ type: "text" as const, label: entry.group }] : []),
		{ type: "link", label: entry.label, url: entry.url },
	];
	for (const [i, segment] of rest.entries()) {
		const sub = subPageLabel(entry.url, segment);
		if (sub) crumbs.push({ type: "page", label: sub });
		else if (i === rest.length - 1)
			crumbs.push({
				type: "page",
				label: idLabels[entry.url]?.(segment) ?? "Chi tiết",
			});
	}
	return crumbs;
};

const withSeparators = (items: NavBreadcrumb[]): NavBreadcrumb[] => {
	const last = items.at(-1);
	if (!last) return [];

	const ancestors = items.slice(0, -1).flatMap((item): NavBreadcrumb[] => [
		{ ...item, className: "hidden md:block" },
		{ type: "separator", className: "hidden md:block" },
	]);
	const current: NavBreadcrumb =
		last.type === "link" ? { type: "page", label: last.label } : last;

	return [...ancestors, current];
};

const withDocCrumb = (crumbs: NavBreadcrumb[], doc: string | undefined) => {
	const last = crumbs.at(-1);
	if (!doc || last?.type !== "page" || last.label !== "Chi tiết") return crumbs;
	return [...crumbs.slice(0, -1), { ...last, label: doc }];
};

export const useBreadcrumbs = () => {
	const pathname = useLocation({ select: (location) => location.pathname });
	const doc = useDocCrumb();

	return useMemo(() => {
		const path = pathname.replace(/\/+$/, "") || "/";
		return withSeparators(withDocCrumb(breadcrumbsFor(path), doc));
	}, [pathname, doc]);
};

const renderItem = (nav: NavBreadcrumb) => {
	switch (nav.type) {
		case "link":
			return (
				<BreadcrumbItem className={nav.className}>
					<BreadcrumbLink render={<Link to={nav.url} />}>
						{nav.label}
					</BreadcrumbLink>
				</BreadcrumbItem>
			);
		case "page":
			return (
				<BreadcrumbItem className={nav.className}>
					<BreadcrumbPage>{nav.label}</BreadcrumbPage>
				</BreadcrumbItem>
			);
		case "text":
			return (
				<BreadcrumbItem className={nav.className}>{nav.label}</BreadcrumbItem>
			);
		case "separator":
			return <BreadcrumbSeparator className={nav.className} />;
		default:
			nav satisfies never;
			return null;
	}
};

export const NavBreadcrumbs = ({ items }: { items: NavBreadcrumb[] }) => (
	<Breadcrumb>
		<BreadcrumbList>
			{items.map((nav, idx) => (
				// biome-ignore lint/suspicious/noArrayIndexKey: static, order-stable list
				<Fragment key={idx}>{renderItem(nav)}</Fragment>
			))}
		</BreadcrumbList>
	</Breadcrumb>
);

const NavHeader = () => {
	const breadcrumbs = useBreadcrumbs();

	return (
		<header className="sticky top-0 z-40 flex h-16 shrink-0 items-center gap-2 bg-background/80 backdrop-blur-md">
			<div className="flex items-center gap-2 px-4">
				<SidebarTrigger className="-ml-1" />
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
	);
};

export default NavHeader;
