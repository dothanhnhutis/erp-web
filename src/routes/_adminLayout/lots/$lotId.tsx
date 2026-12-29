import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { MegaphoneIcon } from "lucide-react";
import * as z from "zod";
import { PartySummary } from "#/components/common/code-name";
import { PageHeader } from "#/components/common/page-header";
import { WarningBox } from "#/components/common/warning-box";
import { Badge } from "#/components/ui/badge";
import { buttonVariants } from "#/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { requirePermission } from "#/features/auth/guards";
import { usePermission } from "#/features/auth/permissions";
import { itemDetailQueryOptions } from "#/features/items/queries";
import { PrintLotStatusButton } from "#/features/labels/components/print-buttons";
import { LotFlags, LotStatusBadge } from "#/features/lots/components/lot-flags";
import { LotInfoTab } from "#/features/lots/components/lot-info-tab";
import { LotMovementsTab } from "#/features/lots/components/lot-movements-tab";
import { LotPackagesTab } from "#/features/lots/components/lot-packages-tab";
import { LotQcActions } from "#/features/lots/components/lot-qc-actions";
import { LotTraceTab } from "#/features/lots/components/lot-trace-tab";
import { lotDetailQueryOptions } from "#/features/lots/queries";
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
						<LotStatusBadge lot={lot} />
						{lot.is_expired && <Badge variant="destructive">Hết hạn</Badge>}
						{lot.expiry_extended && (
							<Badge variant="outline">Đã gia hạn HSD</Badge>
						)}
						<LotFlags lot={lot} />
					</span>
				}
				description={
					<PartySummary name={lot.item.name} code={lot.item.code}>
						Tồn {formatNumber(lot.qty_base)} {lot.item.base_uom_code}
					</PartySummary>
				}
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

			{lot.sale_blocked && lot.status !== "REJECTED" && (
				<WarningBox>
					Mẻ này có dùng lô hết hạn chưa đánh giá lại nên chưa bán được. Nhập
					kết quả kiểm nghiệm đạt cho lô này, hoặc đánh giá lại lô nguyên liệu
					hết hạn, thì mới xuất bán được.
				</WarningBox>
			)}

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
