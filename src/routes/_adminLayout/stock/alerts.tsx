import { useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "#/components/common/page-header";
import { SCROLL_TABS_LIST } from "#/components/common/scroll-tabs";
import { Badge } from "#/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { requirePermission } from "#/features/auth/guards";
import {
	type AlertSearch,
	type AlertTab,
	alertSearchSchema,
	toExpiringQuery,
	toLowStockQuery,
	toRetestQuery,
} from "#/features/stock-reports/alert-search";
import { ExpiringTab } from "#/features/stock-reports/components/expiring-tab";
import { LowStockTab } from "#/features/stock-reports/components/low-stock-tab";
import { RetestTab } from "#/features/stock-reports/components/retest-tab";
import {
	alertSummaryQueryOptions,
	expiringAlertsQueryOptions,
	lowStockAlertsQueryOptions,
	retestAlertsQueryOptions,
} from "#/features/stock-reports/queries";

export const Route = createFileRoute("/_adminLayout/stock/alerts")({
	validateSearch: alertSearchSchema,
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_VIEW"),
	loaderDeps: ({ search }) => search,
	loader: ({ context, deps }) => {
		const client = context.queryClient;
		const tab = deps.tab ?? "expiring";
		if (tab === "expiring")
			void client.prefetchQuery(
				expiringAlertsQueryOptions(toExpiringQuery(deps)),
			);
		if (tab === "retest")
			void client.prefetchQuery(retestAlertsQueryOptions(toRetestQuery(deps)));
		if (tab === "low-stock")
			void client.prefetchQuery(
				lowStockAlertsQueryOptions(toLowStockQuery(deps)),
			);
	},
	component: AlertsPage,
});

function CountBadge({ count, danger }: { count?: number; danger?: boolean }) {
	if (!count) return null;
	return (
		<Badge
			className={
				danger
					? "bg-destructive/10 text-destructive dark:bg-destructive/20"
					: "bg-amber-500/10 text-amber-700 dark:text-amber-400"
			}
		>
			{count.toLocaleString("vi-VN")}
		</Badge>
	);
}

function AlertsPage() {
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const tab = search.tab ?? "expiring";
	const { data: summary } = useQuery(alertSummaryQueryOptions);

	const onSearch = (patch: Partial<AlertSearch>) =>
		navigate({ search: (prev) => ({ ...prev, ...patch }), replace: true });
	const onFilter = (patch: Partial<AlertSearch>) =>
		onSearch({ ...patch, page: undefined });
	const props = { search, onSearch, onFilter };

	return (
		<div className="space-y-6 p-4 md:p-6">
			<PageHeader
				title="Cảnh báo kho"
				description="Lô sắp / đã hết hạn, lô đến hạn kiểm lại và hàng dưới tồn tối thiểu. Số đếm trên tab tính theo ngưỡng mặc định của từng hàng, mọi kho."
			/>

			<Tabs
				value={tab}
				onValueChange={(next) =>
					// Đổi tab: bỏ bộ lọc riêng của tab cũ, giữ kho / loại hàng
					navigate({
						search: (prev) => ({
							tab: next === "expiring" ? undefined : (next as AlertTab),
							location_id: prev.location_id,
							item_type: prev.item_type,
							page_size: prev.page_size,
						}),
						replace: true,
					})
				}
			>
				<TabsList className={SCROLL_TABS_LIST}>
					<TabsTrigger value="expiring">
						Hết hạn / sắp hết hạn
						<CountBadge
							count={summary && summary.expired + summary.expiring}
							danger={!!summary?.expired}
						/>
					</TabsTrigger>
					<TabsTrigger value="retest">
						Đến hạn kiểm lại
						<CountBadge count={summary?.retest_due} />
					</TabsTrigger>
					<TabsTrigger value="low-stock">
						Dưới tồn tối thiểu
						<CountBadge count={summary?.low_stock} />
					</TabsTrigger>
				</TabsList>
			</Tabs>

			{tab === "expiring" && (
				<ExpiringTab {...props} defaultDays={summary?.expiry_warning_days} />
			)}
			{tab === "retest" && (
				<RetestTab {...props} defaultDays={summary?.retest_warning_days} />
			)}
			{tab === "low-stock" && <LowStockTab {...props} />}
		</div>
	);
}
