import { Link, useLocation } from "@tanstack/react-router";
import { ChevronDownIcon, type LucideIcon } from "lucide-react";
import { Fragment, useMemo } from "react";
import { ThemeToggle } from "#/components/common/theme-toggle";
import { NotificationBell } from "#/features/notifications/components/notification-bell";
import { useDocCrumb } from "#/hooks/use-doc-crumb";
import {
	Breadcrumb,
	BreadcrumbEllipsis,
	BreadcrumbItem,
	BreadcrumbLink,
	BreadcrumbList,
	BreadcrumbPage,
	BreadcrumbSeparator,
} from "./ui/breadcrumb";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { Separator } from "./ui/separator";
import { SidebarTrigger } from "./ui/sidebar";

type NavBreadcrumb =
	| {
			type: "link";
			className?: string;
			label: string;
			url: string;
	  }
	| {
			type: "page";
			className?: string;
			label: string;
	  }
	| {
			type: "separator";
			className?: string;
			icon?: LucideIcon;
	  }
	| {
			type: "dropdown";
			className?: string;
			label: string;
			items: { label: string; url: string }[];
	  }
	| {
			type: "ellipsis";
			className?: string;
	  };

type BreadcrumbRoute = {
	pattern: string;
	crumbs: (params: Record<string, string>) => NavBreadcrumb[];
};

const roleGroup: NavBreadcrumb = {
	type: "dropdown",
	label: "Người dùng & vai trò",
	items: [
		{ label: "Người dùng", url: "/users" },
		{ label: "Vai trò", url: "/roles" },
		{ label: "Nhật ký thay đổi", url: "/audit-logs" },
	],
};
const roles: NavBreadcrumb[] = [
	roleGroup,
	{ type: "link", label: "Vai trò", url: "/roles" },
];

const users: NavBreadcrumb[] = [
	roleGroup,
	{ type: "link", label: "Người dùng", url: "/users" },
];

const catalogGroup: NavBreadcrumb = {
	type: "dropdown",
	label: "Danh mục",
	items: [
		{ label: "Hàng hoá", url: "/items" },
		{ label: "Đơn vị tính", url: "/uoms" },
		{ label: "Kho bãi", url: "/warehouses" },
		{ label: "Nhà cung cấp", url: "/vendors" },
		{ label: "Khách hàng", url: "/customers" },
	],
};
const items: NavBreadcrumb[] = [
	catalogGroup,
	{ type: "link", label: "Hàng hoá", url: "/items" },
];
const vendors: NavBreadcrumb[] = [
	catalogGroup,
	{ type: "link", label: "Nhà cung cấp", url: "/vendors" },
];
const customers: NavBreadcrumb[] = [
	catalogGroup,
	{ type: "link", label: "Khách hàng", url: "/customers" },
];
const warehouses: NavBreadcrumb[] = [
	catalogGroup,
	{ type: "link", label: "Kho bãi", url: "/warehouses" },
];

const stockDocGroup: NavBreadcrumb = {
	type: "dropdown",
	label: "Phiếu kho",
	items: [
		{ label: "Tồn đầu kỳ", url: "/stock-openings" },
		{ label: "Nhập kho", url: "/goods-receipts" },
		{ label: "Chuyển kho", url: "/stock-transfers" },
		{ label: "Xuất kho", url: "/stock-issues" },
		{ label: "Điều chỉnh tồn", url: "/stock-adjustments" },
		{ label: "Kiểm kê", url: "/stock-counts" },
	],
};
const stockOpenings: NavBreadcrumb[] = [
	stockDocGroup,
	{ type: "link", label: "Tồn đầu kỳ", url: "/stock-openings" },
];
const goodsReceipts: NavBreadcrumb[] = [
	stockDocGroup,
	{ type: "link", label: "Nhập kho", url: "/goods-receipts" },
];
const stockTransfers: NavBreadcrumb[] = [
	stockDocGroup,
	{ type: "link", label: "Chuyển kho", url: "/stock-transfers" },
];
const stockIssues: NavBreadcrumb[] = [
	stockDocGroup,
	{ type: "link", label: "Xuất kho", url: "/stock-issues" },
];
const stockAdjustments: NavBreadcrumb[] = [
	stockDocGroup,
	{ type: "link", label: "Điều chỉnh tồn", url: "/stock-adjustments" },
];
const stockCounts: NavBreadcrumb[] = [
	stockDocGroup,
	{ type: "link", label: "Kiểm kê", url: "/stock-counts" },
];

const lotGroup: NavBreadcrumb = {
	type: "dropdown",
	label: "Lô & QC",
	items: [
		{ label: "Lô hàng", url: "/lots" },
		{ label: "Lô nhà cung cấp", url: "/vendor-lots" },
		{ label: "Quét mã thùng", url: "/packages/scan" },
	],
};
const lots: NavBreadcrumb[] = [
	lotGroup,
	{ type: "link", label: "Lô hàng", url: "/lots" },
];
const vendorLots: NavBreadcrumb[] = [
	lotGroup,
	{ type: "link", label: "Lô nhà cung cấp", url: "/vendor-lots" },
];

const purchaseGroup: NavBreadcrumb = {
	type: "dropdown",
	label: "Mua hàng",
	items: [
		{ label: "Phiếu mua hàng", url: "/purchase-orders" },
		{ label: "Hoá đơn NCC", url: "/vendor-invoices" },
		{ label: "Phiếu chi NCC", url: "/vendor-payments" },
		{ label: "Công nợ NCC", url: "/payables" },
	],
};
const purchaseOrders: NavBreadcrumb[] = [
	purchaseGroup,
	{ type: "link", label: "Phiếu mua hàng", url: "/purchase-orders" },
];
const vendorInvoices: NavBreadcrumb[] = [
	purchaseGroup,
	{ type: "link", label: "Hoá đơn NCC", url: "/vendor-invoices" },
];
const vendorPayments: NavBreadcrumb[] = [
	purchaseGroup,
	{ type: "link", label: "Phiếu chi NCC", url: "/vendor-payments" },
];
const salesGroup: NavBreadcrumb = {
	type: "dropdown",
	label: "Bán hàng",
	items: [
		{ label: "Đơn bán hàng", url: "/sales-orders" },
		{ label: "Khách trả hàng", url: "/customer-returns" },
	],
};
const salesOrders: NavBreadcrumb[] = [
	salesGroup,
	{ type: "link", label: "Đơn bán hàng", url: "/sales-orders" },
];
const customerReturns: NavBreadcrumb[] = [
	salesGroup,
	{ type: "link", label: "Khách trả hàng", url: "/customer-returns" },
];
const reportGroup: NavBreadcrumb = {
	type: "dropdown",
	label: "Báo cáo kho",
	items: [
		{ label: "Tồn kho", url: "/stock/balances" },
		{ label: "Sổ kho", url: "/stock/movements" },
		{ label: "Thẻ kho", url: "/stock/card" },
		{ label: "Nhập – xuất – tồn", url: "/stock/summary" },
		{ label: "Kiểm nhập nguyên liệu", url: "/reports/material-receipts" },
		{ label: "Điều chỉnh giá vốn", url: "/cost-adjustments" },
		{ label: "Cảnh báo", url: "/stock/alerts" },
		{ label: "Khoá sổ kho", url: "/inventory-periods" },
	],
};
const costAdjustments: NavBreadcrumb[] = [
	reportGroup,
	{ type: "link", label: "Điều chỉnh giá vốn", url: "/cost-adjustments" },
];
const report = (label: string, url: string): NavBreadcrumb[] => [
	reportGroup,
	{ type: "link", label, url },
];
const inventoryPeriods = report("Khoá sổ kho", "/inventory-periods");

const productionGroup: NavBreadcrumb = {
	type: "dropdown",
	label: "Sản xuất",
	items: [
		{ label: "Công thức (BOM)", url: "/boms" },
		{ label: "Lệnh sản xuất", url: "/production-orders" },
		{ label: "Lô thị trường", url: "/market-lots" },
	],
};
const boms: NavBreadcrumb[] = [
	productionGroup,
	{ type: "link", label: "Công thức (BOM)", url: "/boms" },
];
const productionOrders: NavBreadcrumb[] = [
	productionGroup,
	{ type: "link", label: "Lệnh sản xuất", url: "/production-orders" },
];
const marketLots: NavBreadcrumb[] = [
	productionGroup,
	{ type: "link", label: "Lô thị trường", url: "/market-lots" },
];

const settingGroup: NavBreadcrumb = {
	type: "dropdown",
	label: "Cài đặt",
	items: [
		{ label: "Tài khoản", url: "/settings" },
		{ label: "Phiên đăng nhập", url: "/settings/sessions" },
		{ label: "Thông báo", url: "/settings/notification" },
		{ label: "Giao diện", url: "/settings/appearance" },
	],
};

const sessions: NavBreadcrumb[] = [
	settingGroup,
	{ type: "link", label: "Phiên đăng nhập", url: "/settings/sessions" },
];

const notification: NavBreadcrumb[] = [
	settingGroup,
	{ type: "link", label: "Thông báo", url: "/settings/notification" },
];

const breadcrumbRoutes: BreadcrumbRoute[] = [
	{ pattern: "/roles", crumbs: () => roles },
	{
		pattern: "/roles/new",
		crumbs: () => [...roles, { type: "page", label: "Thêm mới" }],
	},
	{
		pattern: "/roles/$id",
		crumbs: () => [...roles, { type: "page", label: "Chi tiết" }],
	},
	{ pattern: "/users", crumbs: () => users },
	{
		pattern: "/users/$id",
		crumbs: () => [...users, { type: "page", label: "Chi tiết" }],
	},
	{
		pattern: "/audit-logs",
		crumbs: () => [roleGroup, { type: "page", label: "Nhật ký thay đổi" }],
	},
	{ pattern: "/items", crumbs: () => items },
	{
		pattern: "/items/new",
		crumbs: () => [...items, { type: "page", label: "Thêm mới" }],
	},
	{
		pattern: "/items/$id",
		crumbs: () => [...items, { type: "page", label: "Chi tiết" }],
	},
	{
		pattern: "/uoms",
		crumbs: () => [catalogGroup, { type: "page", label: "Đơn vị tính" }],
	},
	{ pattern: "/vendors", crumbs: () => vendors },
	{
		pattern: "/vendors/$id",
		crumbs: () => [...vendors, { type: "page", label: "Chi tiết" }],
	},
	{ pattern: "/customers", crumbs: () => customers },
	{
		pattern: "/customers/$id",
		crumbs: () => [...customers, { type: "page", label: "Chi tiết" }],
	},
	{ pattern: "/sales-orders", crumbs: () => salesOrders },
	{
		pattern: "/sales-orders/new",
		crumbs: () => [...salesOrders, { type: "page", label: "Tạo mới" }],
	},
	{
		pattern: "/sales-orders/$id",
		crumbs: () => [...salesOrders, { type: "page", label: "Chi tiết" }],
	},
	{ pattern: "/customer-returns", crumbs: () => customerReturns },
	{
		pattern: "/customer-returns/new",
		crumbs: () => [...customerReturns, { type: "page", label: "Tạo mới" }],
	},
	{
		pattern: "/customer-returns/$id",
		crumbs: () => [...customerReturns, { type: "page", label: "Chi tiết" }],
	},
	{ pattern: "/purchase-orders", crumbs: () => purchaseOrders },
	{
		pattern: "/purchase-orders/new",
		crumbs: () => [...purchaseOrders, { type: "page", label: "Tạo mới" }],
	},
	{
		pattern: "/purchase-orders/$id",
		crumbs: () => [...purchaseOrders, { type: "page", label: "Chi tiết" }],
	},
	{ pattern: "/vendor-invoices", crumbs: () => vendorInvoices },
	{
		pattern: "/vendor-invoices/new",
		crumbs: () => [...vendorInvoices, { type: "page", label: "Tạo mới" }],
	},
	{
		pattern: "/vendor-invoices/$id",
		crumbs: () => [...vendorInvoices, { type: "page", label: "Chi tiết" }],
	},
	{ pattern: "/vendor-payments", crumbs: () => vendorPayments },
	{
		pattern: "/vendor-payments/new",
		crumbs: () => [...vendorPayments, { type: "page", label: "Tạo mới" }],
	},
	{
		pattern: "/vendor-payments/$id",
		crumbs: () => [...vendorPayments, { type: "page", label: "Chi tiết" }],
	},
	{
		pattern: "/payables",
		crumbs: () => [purchaseGroup, { type: "page", label: "Công nợ NCC" }],
	},
	{ pattern: "/cost-adjustments", crumbs: () => costAdjustments },
	{ pattern: "/boms", crumbs: () => boms },
	{
		pattern: "/boms/new",
		crumbs: () => [...boms, { type: "page", label: "Thêm mới" }],
	},
	{
		pattern: "/boms/$id",
		crumbs: () => [...boms, { type: "page", label: "Chi tiết" }],
	},
	{ pattern: "/production-orders", crumbs: () => productionOrders },
	{
		pattern: "/production-orders/new",
		crumbs: () => [...productionOrders, { type: "page", label: "Thêm mới" }],
	},
	{
		pattern: "/production-orders/$id",
		crumbs: () => [...productionOrders, { type: "page", label: "Chi tiết" }],
	},
	{ pattern: "/market-lots", crumbs: () => marketLots },
	{
		pattern: "/market-lots/$id",
		crumbs: () => [...marketLots, { type: "page", label: "Chi tiết" }],
	},
	{
		pattern: "/stock/balances",
		crumbs: () => report("Tồn kho", "/stock/balances"),
	},
	{
		pattern: "/stock/movements",
		crumbs: () => report("Sổ kho", "/stock/movements"),
	},
	{ pattern: "/stock/card", crumbs: () => report("Thẻ kho", "/stock/card") },
	{
		pattern: "/stock/summary",
		crumbs: () => report("Nhập – xuất – tồn", "/stock/summary"),
	},
	{
		pattern: "/reports/material-receipts",
		crumbs: () => report("Kiểm nhập nguyên liệu", "/reports/material-receipts"),
	},
	{
		pattern: "/stock/alerts",
		crumbs: () => report("Cảnh báo", "/stock/alerts"),
	},
	{ pattern: "/inventory-periods", crumbs: () => inventoryPeriods },
	{
		pattern: "/inventory-periods/$id",
		crumbs: ({ id }) => [
			...inventoryPeriods,
			{ type: "page", label: `Kỳ ${id.slice(5, 7)}/${id.slice(0, 4)}` },
		],
	},
	{
		pattern: "/cost-adjustments/$id",
		crumbs: () => [...costAdjustments, { type: "page", label: "Chi tiết" }],
	},
	{ pattern: "/stock-openings", crumbs: () => stockOpenings },
	{
		pattern: "/stock-openings/new",
		crumbs: () => [...stockOpenings, { type: "page", label: "Tạo mới" }],
	},
	{
		pattern: "/stock-openings/$id",
		crumbs: () => [...stockOpenings, { type: "page", label: "Chi tiết" }],
	},
	{ pattern: "/goods-receipts", crumbs: () => goodsReceipts },
	{
		pattern: "/goods-receipts/new",
		crumbs: () => [...goodsReceipts, { type: "page", label: "Tạo mới" }],
	},
	{
		pattern: "/goods-receipts/$id",
		crumbs: () => [...goodsReceipts, { type: "page", label: "Chi tiết" }],
	},
	{ pattern: "/stock-transfers", crumbs: () => stockTransfers },
	{
		pattern: "/stock-transfers/new",
		crumbs: () => [...stockTransfers, { type: "page", label: "Tạo mới" }],
	},
	{
		pattern: "/stock-transfers/$id",
		crumbs: () => [...stockTransfers, { type: "page", label: "Chi tiết" }],
	},
	{ pattern: "/stock-issues", crumbs: () => stockIssues },
	{
		pattern: "/stock-issues/new",
		crumbs: () => [...stockIssues, { type: "page", label: "Tạo mới" }],
	},
	{
		pattern: "/stock-issues/$id",
		crumbs: () => [...stockIssues, { type: "page", label: "Chi tiết" }],
	},
	{ pattern: "/stock-adjustments", crumbs: () => stockAdjustments },
	{
		pattern: "/stock-adjustments/new",
		crumbs: () => [...stockAdjustments, { type: "page", label: "Tạo mới" }],
	},
	{
		pattern: "/stock-adjustments/$id",
		crumbs: () => [...stockAdjustments, { type: "page", label: "Chi tiết" }],
	},
	{ pattern: "/stock-counts", crumbs: () => stockCounts },
	{
		pattern: "/stock-counts/new",
		crumbs: () => [...stockCounts, { type: "page", label: "Tạo mới" }],
	},
	{
		pattern: "/stock-counts/$id",
		crumbs: () => [...stockCounts, { type: "page", label: "Chi tiết" }],
	},
	{ pattern: "/lots", crumbs: () => lots },
	{
		pattern: "/lots/$id",
		crumbs: () => [...lots, { type: "page", label: "Chi tiết" }],
	},
	{
		pattern: "/lots/$id/recall",
		crumbs: () => [...lots, { type: "page", label: "Thu hồi" }],
	},
	{
		pattern: "/market-lots/$id/recall",
		crumbs: () => [...marketLots, { type: "page", label: "Thu hồi" }],
	},
	{ pattern: "/vendor-lots", crumbs: () => vendorLots },
	{
		pattern: "/vendor-lots/$id",
		crumbs: () => [...vendorLots, { type: "page", label: "Chi tiết" }],
	},
	{
		pattern: "/packages/scan",
		crumbs: () => [lotGroup, { type: "page", label: "Quét mã thùng" }],
	},
	{ pattern: "/warehouses", crumbs: () => warehouses },
	{
		pattern: "/warehouses/zones",
		crumbs: () => [...warehouses, { type: "page", label: "Khu vực" }],
	},
	{
		pattern: "/warehouses/bins",
		crumbs: () => [...warehouses, { type: "page", label: "Vị trí" }],
	},
	{
		pattern: "/settings",
		crumbs: () => [settingGroup, { type: "page", label: "Tài khoản" }],
	},
	{
		pattern: "/settings/sessions",
		crumbs: () => sessions,
	},
	{
		pattern: "/settings/notification",
		crumbs: () => notification,
	},
	{
		pattern: "/settings/appearance",
		crumbs: () => [
			settingGroup,
			{ type: "link", label: "Giao diện", url: "/settings/appearance" },
		],
	},
	{
		pattern: "/dashboard",
		crumbs: () => [{ type: "page", label: "Tổng quan" }],
	},
	{
		pattern: "/notifications",
		crumbs: () => [{ type: "page", label: "Thông báo" }],
	},
];

const matchPath = (
	pattern: string,
	path: string,
): Record<string, string> | null => {
	const patternSegments = pattern.split("/");
	const pathSegments = path.split("/");
	if (patternSegments.length !== pathSegments.length) return null;

	const params: Record<string, string> = {};
	for (const [i, segment] of patternSegments.entries()) {
		if (segment.startsWith("$")) params[segment.slice(1)] = pathSegments[i];
		else if (segment !== pathSegments[i]) return null;
	}
	return params;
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
		for (const route of breadcrumbRoutes) {
			const params = matchPath(route.pattern, path);
			if (params)
				return withSeparators(withDocCrumb(route.crumbs(params), doc));
		}
		return withSeparators(fromSegments(path));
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
		case "separator": {
			const Icon = nav.icon;
			return (
				<BreadcrumbSeparator className={nav.className}>
					{Icon ? <Icon /> : undefined}
				</BreadcrumbSeparator>
			);
		}
		case "dropdown":
			return (
				<BreadcrumbItem className={nav.className}>
					<DropdownMenu>
						<DropdownMenuTrigger className="flex items-center gap-1 transition-colors hover:text-foreground [&>svg]:size-3.5">
							{nav.label}
							<ChevronDownIcon />
						</DropdownMenuTrigger>
						<DropdownMenuContent className="w-auto">
							{nav.items.map((item) => (
								<DropdownMenuItem
									key={item.url}
									render={<Link to={item.url} />}
								>
									{item.label}
								</DropdownMenuItem>
							))}
						</DropdownMenuContent>
					</DropdownMenu>
				</BreadcrumbItem>
			);
		case "ellipsis":
			return (
				<BreadcrumbItem className={nav.className}>
					<BreadcrumbEllipsis />
				</BreadcrumbItem>
			);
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
