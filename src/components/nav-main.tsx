import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { Fragment, useEffect, useMemo, useState } from "react";
import {
  filterNav,
  type NavBadgeKey,
  type NavSideBar,
  type NavSiderBarItem,
  navMain,
} from "#/config/navigation";
import { hasPermission } from "#/features/auth/permissions";
import { authQueryOptions } from "#/features/auth/queries";
import { alertSummaryQueryOptions } from "#/features/stock-reports/queries";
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

const isPathActive = (url: string | undefined, pathname: string) =>
  !!url &&
  url !== "#" &&
  (url === "/"
    ? pathname === "/"
    : pathname === url || pathname.startsWith(`${url}/`));

type NavBadges = Partial<Record<NavBadgeKey, number>>;

const badgeCount = (
  item: NavSideBar | NavSiderBarItem,
  badges: NavBadges,
): number =>
  "items" in item && item.items
    ? item.items.reduce((sum, child) => sum + badgeCount(child, badges), 0)
    : "badge" in item && item.badge
      ? (badges[item.badge] ?? 0)
      : 0;

function NavBadge({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive/10 px-1.5 text-xs font-medium text-destructive tabular-nums group-data-[collapsible=icon]:hidden">
      {count > 99 ? "99+" : count}
    </span>
  );
}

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

  const { data: alerts } = useQuery({
    ...alertSummaryQueryOptions,
    enabled: hasPermission(user, "STOCK_VIEW"),
  });
  const badges: NavBadges = {
    stockAlerts: alerts
      ? alerts.expired + alerts.expiring + alerts.retest_due + alerts.low_stock
      : 0,
  };

  return (
    <SidebarGroup>
      <SidebarGroupLabel>Chức năng</SidebarGroupLabel>
      <SidebarMenu>
        {items.map((item) => (
          <Fragment key={item.title}>
            {generateNav(item, pathname, badges)}
          </Fragment>
        ))}
      </SidebarMenu>
    </SidebarGroup>
  );
}

function NavGroup({
  item,
  pathname,
  badges,
}: {
  item: NavSideBar & Required<Pick<NavSideBar, "items">>;
  pathname: string;
  badges: NavBadges;
}) {
  const active = isNavActive(item, pathname);
  const [open, setOpen] = useState(active);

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
          {!open && <NavBadge count={badgeCount(item, badges)} />}
          <ChevronRight className="ml-auto group-data-panel-open/menu-button:rotate-90" />
        </SidebarMenuButton>
      )}

      <CollapsibleContent>
        <SidebarMenuSub className="mr-0 pr-0">
          {item.items.map((child) => (
            <Fragment key={child.title}>
              {generateNav(child, pathname, badges)}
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
  badges: NavBadges,
): React.ReactNode {
  if ("icon" in item) {
    if (item.items) {
      return (
        <NavGroup
          item={{ ...item, items: item.items }}
          pathname={pathname}
          badges={badges}
        />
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
      <NavBadge count={badgeCount(item, badges)} />
    </SidebarMenuButton>
  );
}
