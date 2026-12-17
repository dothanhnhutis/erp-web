import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { MegaphoneIcon } from "lucide-react";
import * as z from "zod";
import { PageHeader } from "#/components/common/page-header";
import { StatusBadge } from "#/components/common/status-badge";
import { Badge } from "#/components/ui/badge";
import { buttonVariants } from "#/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { requirePermission } from "#/features/auth/guards";
import { usePermission } from "#/features/auth/permissions";
import { itemDetailQueryOptions } from "#/features/items/queries";
import { PrintLotStatusButton } from "#/features/labels/components/print-buttons";
import { LotInfoTab } from "#/features/lots/components/lot-info-tab";
import { LotMovementsTab } from "#/features/lots/components/lot-movements-tab";
import { LotPackagesTab } from "#/features/lots/components/lot-packages-tab";
import { LotQcActions } from "#/features/lots/components/lot-qc-actions";
import { LotTraceTab } from "#/features/lots/components/lot-trace-tab";
import { lotDetailQueryOptions } from "#/features/lots/queries";
import { lotStatusMap } from "#/features/stock-docs/constants";
import { formatNumber } from "#/lib/format";

const TABS = ["info", "packages", "movements", "trace"] as const;
type Tab = (typeof TABS)[number];

export const Route = createFileRoute("/_adminLayout/lots/$lotId")({
	validateSearch: z.object({
		tab: z.enum(TABS).optional().catch(undefined),
	}),
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "STOCK_VIEW"),
	loader: ({ context, params }) =>
		context.queryClient.ensureQueryData(lotDetailQueryOptions(params.lotId)),
	component: LotDetailPage,
});

function LotDetailPage() {
	const { lotId } = Route.useParams();
	const { tab = "info" } = Route.useSearch();
	const navigate = Route.useNavigate();
	const { data: lot } = useSuspenseQuery(lotDetailQueryOptions(lotId));
	const canViewItem = usePermission("ITEM_VIEW");
	const item = useQuery({
		...itemDetailQueryOptions(lot.item.id),
		enabled:
			canViewItem && (lot.status === "QUARANTINE" || lot.status === "RETEST"),
	});

	return (
		<div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6">
			<PageHeader
				crumb={lot.lot_code}
				back={{ to: "/lots", label: "Lô hàng" }}
				title={
					<span className="flex flex-wrap items-center gap-3">
						<span className="font-mono">{lot.lot_code}</span>
						<StatusBadge status={lot.status} map={lotStatusMap} />
						{lot.is_expired && <Badge variant="destructive">Hết hạn</Badge>}
						{lot.expiry_extended && (
							<Badge variant="outline">Đã gia hạn HSD</Badge>
						)}
					</span>
				}
				description={`${lot.item.code} — ${lot.item.name} · Tồn ${formatNumber(lot.qty_base)} ${lot.item.base_uom_code}`}
				actions={
					<>
						<Link
							to="/lots/$lotId/recall"
							params={{ lotId: lot.id }}
							className={buttonVariants({ variant: "outline" })}
						>
							<MegaphoneIcon />
							Thu hồi
						</Link>
						<PrintLotStatusButton lotIds={[lot.id]} />
						<LotQcActions lot={lot} lotManaged={item.data?.is_lot_managed} />
					</>
				}
			/>

			<Tabs
				value={tab}
				onValueChange={(next) =>
					navigate({
						search: { tab: next === "info" ? undefined : (next as Tab) },
						replace: true,
					})
				}
			>
				<TabsList>
					<TabsTrigger value="info">Thông tin</TabsTrigger>
					<TabsTrigger value="packages">Thùng</TabsTrigger>
					<TabsTrigger value="movements">Thẻ kho</TabsTrigger>
					<TabsTrigger value="trace">Truy xuất</TabsTrigger>
				</TabsList>
				<TabsContent value="info" className="pt-4">
					<LotInfoTab lot={lot} />
				</TabsContent>
				<TabsContent value="packages" className="pt-4">
					<LotPackagesTab lot={lot} />
				</TabsContent>
				<TabsContent value="movements" className="pt-4">
					<LotMovementsTab lot={lot} />
				</TabsContent>
				<TabsContent value="trace" className="pt-4">
					<LotTraceTab lot={lot} />
				</TabsContent>
			</Tabs>
		</div>
	);
}
