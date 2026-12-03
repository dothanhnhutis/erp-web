import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "@tanstack/react-router";
import {
  ChartColumnIcon,
  ChevronRight,
  FactoryIcon,
  FlaskConicalIcon,
  type LucideIcon,
  PackageIcon,
  SettingsIcon,
  ShoppingCartIcon,
  UserKeyIcon,
  WarehouseIcon,
} from "lucide-react";
import { Fragment, useEffect, useMemo, useState } from "react";
import type { User } from "#/api/user-api";
import {
  hasPermission,
  type PermissionRequirement,
} from "#/features/auth/permissions";
import { authQueryOptions } from "#/features/auth/queries";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
} from "@/components/ui/sidebar";

export type NavSideBar = {
  title: string;
  url?: string | undefined;
  icon: LucideIcon;
  /** Quyền cần có để thấy mục này (nhóm tự ẩn khi không còn mục con nào) */
  perm?: PermissionRequirement;
  items?: (NavSiderBarItem | NavSideBar)[];
};

export type NavSiderBarItem = {
  title: string;
  url: string;
  perm?: PermissionRequirement;
};

// Menu theo các module của erp-be. Trang chưa làm sẽ hiện "không tìm thấy trang"
// (xem defaultNotFoundComponent trong router.tsx) cho tới khi được xây dựng.
const navMain: NavSideBar[] = [
  {
    title: "Người dùng & Vai trò",
    icon: UserKeyIcon,
    items: [
      { title: "Người dùng", url: "/users", perm: "USER_VIEW" },
      { title: "Vai trò", url: "/roles", perm: "ROLE_VIEW" },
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
    ],
  },
  {
    title: "Báo cáo kho",
    icon: ChartColumnIcon,
    items: [
      { title: "Tồn kho", url: "/stock/balances", perm: "STOCK_VIEW" },
      { title: "Sổ kho", url: "/stock/movements", perm: "STOCK_VIEW" },
      { title: "Nhập – xuất – tồn", url: "/stock/summary", perm: "STOCK_VIEW" },
      { title: "Cảnh báo", url: "/stock/alerts", perm: "STOCK_VIEW" },
      { title: "Khoá sổ kho", url: "/inventory-periods", perm: "STOCK_VIEW" },
    ],
  },
  {
    title: "Sản xuất",
    icon: FactoryIcon,
    items: [
      { title: "Công thức (BOM)", url: "/boms", perm: "BOM_VIEW" },
      {
        title: "Lệnh sản xuất",
        url: "/production-orders",
        perm: "PRODUCTION_ORDER_VIEW",
      },
    ],
  },
  {
    title: "Cài đặt",
    icon: SettingsIcon,
    items: [
      { title: "Tài khoản", url: "/settings" },
      { title: "Phiên đăng nhập", url: "/settings/sessions" },
      { title: "Thông báo", url: "/settings/notification" },
    ],
  },
];

/** Bỏ các mục user không có quyền; nhóm không còn mục con thì bỏ luôn */
function filterNav<T extends NavSideBar | NavSiderBarItem>(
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

// Match by whole segments so "/roles" covers "/roles/1/edit" but not "/rolesx".
const isPathActive = (url: string | undefined, pathname: string) =>
  !!url &&
  url !== "#" &&
  (url === "/"
    ? pathname === "/"
    : pathname === url || pathname.startsWith(`${url}/`));

const isNavActive = (
  item: NavSideBar | NavSiderBarItem,
  pathname: string,
): boolean =>
  isPathActive(item.url, pathname) ||
  ("items" in item &&
    !!item.items?.some((child) => isNavActive(child, pathname)));

export function NavMain() {
  const pathname =
    useLocation({ select: (location) => location.pathname }).replace(
      /\/+$/,
      "",
    ) || "/";

  const { data: user } = useQuery(authQueryOptions);
  const items = useMemo(() => filterNav(navMain, user), [user]);

  return (
    <SidebarGroup>
      <SidebarGroupLabel>Chức năng</SidebarGroupLabel>
      <SidebarMenu>
        {items.map((item) => (
          <Fragment key={item.title}>{generateNav(item, pathname)}</Fragment>
        ))}
      </SidebarMenu>
    </SidebarGroup>
  );
}

function NavGroup({
  item,
  pathname,
}: {
  item: NavSideBar & Required<Pick<NavSideBar, "items">>;
  pathname: string;
}) {
  const active = isNavActive(item, pathname);
  const [open, setOpen] = useState(active);

  // Open the group when navigating into one of its pages, but never auto-close it.
  useEffect(() => {
    if (active) setOpen(true);
  }, [active]);

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      render={<SidebarMenuItem />}
    >
      {item.url ? (
        <>
          <SidebarMenuButton
            isActive={isPathActive(item.url, pathname)}
            render={<Link to={item.url} />}
            tooltip={item.title}
          >
            <item.icon />
            <span>{item.title}</span>
          </SidebarMenuButton>

          <CollapsibleTrigger
            render={<SidebarMenuAction className="data-panel-open:rotate-90" />}
          >
            <ChevronRight />
            <span className="sr-only">Toggle</span>
          </CollapsibleTrigger>
        </>
      ) : (
        <SidebarMenuButton render={<CollapsibleTrigger />} tooltip={item.title}>
          <item.icon />
          <span>{item.title}</span>
          <ChevronRight className="ml-auto group-data-panel-open/menu-button:rotate-90" />
        </SidebarMenuButton>
      )}

      <CollapsibleContent>
        <SidebarMenuSub className="mr-0 pr-0">
          {item.items.map((child) => (
            <Fragment key={child.title}>
              {generateNav(child, pathname)}
            </Fragment>
          ))}
        </SidebarMenuSub>
      </CollapsibleContent>
    </Collapsible>
  );
}

function generateNav(
  item: NavSideBar | NavSiderBarItem,
  pathname: string,
): React.ReactNode {
  if ("icon" in item) {
    if (item.items) {
      return (
        <NavGroup item={{ ...item, items: item.items }} pathname={pathname} />
      );
    }
    return (
      <SidebarMenuButton
        isActive={isPathActive(item.url, pathname)}
        render={<Link to={item.url} />}
        tooltip={item.title}
      >
        <item.icon />
        <span>{item.title}</span>
      </SidebarMenuButton>
    );
  }

  return (
    <SidebarMenuButton
      isActive={isPathActive(item.url, pathname)}
      render={<Link to={item.url} />}
      tooltip={item.title}
    >
      <span>{item.title}</span>
    </SidebarMenuButton>
  );
}
