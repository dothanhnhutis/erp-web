import {
	ChartColumnIcon,
	FactoryIcon,
	FlaskConicalIcon,
	LayoutDashboardIcon,
	type LucideIcon,
	PackageIcon,
	ReceiptTextIcon,
	SettingsIcon,
	ShieldCheckIcon,
	ShoppingCartIcon,
	UserKeyIcon,
	WarehouseIcon,
} from "lucide-react";
import type { User } from "#/api/user-api";
import {
	hasPermission,
	type PermissionRequirement,
} from "#/features/auth/permissions";

export type NavBadgeKey = "stockAlerts";

export type NavSideBar = {
	title: string;
	url?: string | undefined;
	icon: LucideIcon;
	perm?: PermissionRequirement;
	items?: (NavSiderBarItem | NavSideBar)[];
};

export type NavSiderBarItem = {
	title: string;
	url: string;
	perm?: PermissionRequirement;
	badge?: NavBadgeKey;
};

export const navMain: NavSideBar[] = [
	{ title: "Tổng quan", url: "/dashboard", icon: LayoutDashboardIcon },
	{
		title: "Người dùng & Vai trò",
		icon: UserKeyIcon,
		items: [
			{ title: "Người dùng", url: "/users", perm: "USER_VIEW" },
			{ title: "Vai trò", url: "/roles", perm: "ROLE_VIEW" },
			{
				title: "Nhật ký thay đổi",
				url: "/audit-logs",
				perm: "AUDIT_LOG_VIEW",
			},
		],
	},
	{
		title: "Danh mục",
		icon: PackageIcon,
		items: [
			{ title: "Hàng hoá", url: "/items", perm: "ITEM_VIEW" },
			{ title: "Đơn vị tính", url: "/uoms", perm: "ITEM_VIEW" },
			{ title: "Kho bãi", url: "/warehouses", perm: "WAREHOUSE_VIEW" },
			{ title: "Nhà cung cấp", url: "/vendors", perm: "VENDOR_VIEW" },
			{ title: "Khách hàng", url: "/customers", perm: "CUSTOMER_VIEW" },
		],
	},
	{
		title: "Mua hàng",
		icon: ShoppingCartIcon,
		items: [
			{
				title: "Phiếu mua hàng",
				url: "/purchase-orders",
				perm: "PURCHASE_ORDER_VIEW",
			},
			{
				title: "Giá hàng hoá",
				url: "/item-prices",
				perm: "PURCHASE_ORDER_VIEW",
			},
			{
				title: "Hoá đơn NCC",
				url: "/vendor-invoices",
				perm: "VENDOR_INVOICE_VIEW",
			},
			{
				title: "Phiếu chi NCC",
				url: "/vendor-payments",
				perm: "VENDOR_PAYMENT_VIEW",
			},
			{
				title: "Công nợ NCC",
				url: "/payables",
				perm: "VENDOR_PAYMENT_VIEW",
			},
		],
	},
	{
		title: "Bán hàng",
		icon: ReceiptTextIcon,
		items: [
			{
				title: "Đơn bán hàng",
				url: "/sales-orders",
				perm: "SALES_ORDER_VIEW",
			},
			{
				title: "Khách trả hàng",
				url: "/customer-returns",
				perm: "CUSTOMER_RETURN_VIEW",
			},
			{
				title: "Hoá đơn bán",
				url: "/customer-invoices",
				perm: "CUSTOMER_INVOICE_VIEW",
			},
			{
				title: "Phiếu thu",
				url: "/customer-receipts",
				perm: "CUSTOMER_RECEIPT_VIEW",
			},
			{
				title: "Công nợ khách hàng",
				url: "/receivables",
				perm: "CUSTOMER_RECEIPT_VIEW",
			},
		],
	},
	{
		title: "Phiếu kho",
		icon: WarehouseIcon,
		items: [
			{
				title: "Tồn đầu kỳ",
				url: "/stock-openings",
				perm: "STOCK_OPENING_VIEW",
			},
			{ title: "Nhập kho", url: "/goods-receipts", perm: "GOODS_RECEIPT_VIEW" },
			{
				title: "Chuyển kho",
				url: "/stock-transfers",
				perm: "STOCK_TRANSFER_VIEW",
			},
			{ title: "Xuất kho", url: "/stock-issues", perm: "STOCK_ISSUE_VIEW" },
			{
				title: "Điều chỉnh tồn",
				url: "/stock-adjustments",
				perm: "STOCK_ADJUSTMENT_VIEW",
			},
			{ title: "Kiểm kê", url: "/stock-counts", perm: "STOCK_COUNT_VIEW" },
		],
	},
	{
		title: "Lô & QC",
		icon: FlaskConicalIcon,
		items: [
			{ title: "Lô hàng", url: "/lots", perm: "STOCK_VIEW" },
			{ title: "Lô nhà cung cấp", url: "/vendor-lots", perm: "STOCK_VIEW" },
			{ title: "Quét mã thùng", url: "/packages/scan", perm: "STOCK_VIEW" },
			{
				title: "Tiêu chuẩn chất lượng",
				url: "/item-specs",
				perm: "ITEM_VIEW",
			},
			{
				title: "Phiếu kiểm nghiệm",
				url: "/test-reports",
				perm: "STOCK_VIEW",
			},
		],
	},
	{
		title: "Hệ thống chất lượng",
		icon: ShieldCheckIcon,
		items: [
			{ title: "Phiếu sai lệch", url: "/deviations", perm: "STOCK_VIEW" },
			{ title: "Khiếu nại", url: "/complaints", perm: "STOCK_VIEW" },
			{
				title: "Thiết bị, phòng",
				url: "/equipment",
				perm: ["STOCK_VIEW", "PRODUCTION_ORDER_VIEW"],
			},
			{ title: "Tài liệu", url: "/documents", perm: "STOCK_VIEW" },
			{ title: "Đào tạo", url: "/trainings", perm: "STOCK_VIEW" },
			{
				title: "Tự kiểm tra",
				url: "/internal-audits",
				perm: "STOCK_VIEW",
			},
		],
	},
	{
		title: "Báo cáo kho",
		icon: ChartColumnIcon,
		items: [
			{ title: "Tồn kho", url: "/stock/balances", perm: "STOCK_VIEW" },
			{ title: "Sổ kho", url: "/stock/movements", perm: "STOCK_VIEW" },
			{ title: "Thẻ kho", url: "/stock/card", perm: "STOCK_VIEW" },
			{ title: "Nhập – xuất – tồn", url: "/stock/summary", perm: "STOCK_VIEW" },
			{
				title: "Kiểm nhập nguyên liệu",
				url: "/reports/material-receipts",
				perm: "GOODS_RECEIPT_VIEW",
			},
			{
				title: "Điều chỉnh giá vốn",
				url: "/cost-adjustments",
				perm: "STOCK_VIEW",
			},
			{
				title: "Cảnh báo",
				url: "/stock/alerts",
				perm: "STOCK_VIEW",
				badge: "stockAlerts",
			},
			{ title: "Khoá sổ kho", url: "/inventory-periods", perm: "STOCK_VIEW" },
		],
	},
	{
		title: "Sản xuất",
		icon: FactoryIcon,
		items: [
			{ title: "Công thức (BOM)", url: "/boms", perm: "BOM_VIEW" },
			{
				title: "Kế hoạch sản xuất",
				url: "/production-plans",
				perm: "PRODUCTION_ORDER_VIEW",
			},
			{
				title: "Lệnh sản xuất",
				url: "/production-orders",
				perm: "PRODUCTION_ORDER_VIEW",
			},
			{
				title: "Hồ sơ lô sản xuất",
				url: "/batch-records",
				perm: "PRODUCTION_ORDER_VIEW",
			},
			{ title: "Lô thị trường", url: "/market-lots", perm: "STOCK_VIEW" },
		],
	},
	{
		title: "Cài đặt",
		icon: SettingsIcon,
		items: [
			{ title: "Tài khoản", url: "/settings" },
			{ title: "Phiên đăng nhập", url: "/settings/sessions" },
			{ title: "Thông báo", url: "/settings/notification" },
			{
				title: "Chế độ vận hành",
				url: "/operation-mode",
				perm: "OPERATION_MODE_CHANGE",
			},
		],
	},
];

export function filterNav<T extends NavSideBar | NavSiderBarItem>(
	items: T[],
	user: User | null | undefined,
): T[] {
	return items.flatMap((item) => {
		if (item.perm && !hasPermission(user, item.perm)) return [];
		if ("items" in item && item.items) {
			const children = filterNav(item.items, user);
			return children.length > 0 ? [{ ...item, items: children }] : [];
		}
		return [item];
	});
}

export function getHomePath(user: User | null | undefined): string {
	const find = (
		items: (NavSideBar | NavSiderBarItem)[],
	): string | undefined => {
		for (const item of items) {
			if ("items" in item && item.items) {
				const url = find(item.items);
				if (url) return url;
			} else if (item.url) {
				return item.url;
			}
		}
		return undefined;
	};
	return find(filterNav(navMain, user)) ?? "/settings";
}
