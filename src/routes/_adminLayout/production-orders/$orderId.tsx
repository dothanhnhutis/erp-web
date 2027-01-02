import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import * as z from "zod";
import { PartySummary } from "#/components/common/code-name";
import { PageHeader } from "#/components/common/page-header";
import { RichTextView } from "#/components/common/rich-text/rich-text-view";
import { SCROLL_TABS_LIST } from "#/components/common/scroll-tabs";
import { StatusBadge } from "#/components/common/status-badge";
import { WarningBox } from "#/components/common/warning-box";
import { Badge } from "#/components/ui/badge";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "#/components/ui/tabs";
import { requirePermission } from "#/features/auth/guards";
import { usePermission } from "#/features/auth/permissions";
import { productionTypeLabels } from "#/features/boms/constants";
import { CompleteDialog } from "#/features/production-orders/components/complete-dialog";
import { DossierTab } from "#/features/production-orders/components/dossier-tab";
import { MaterialsTab } from "#/features/production-orders/components/materials-tab";
import { OrderActions } from "#/features/production-orders/components/order-actions";
import { OrderAuditCard } from "#/features/production-orders/components/order-audit-card";
import { OrderHeaderForm } from "#/features/production-orders/components/order-header-form";
import {
	IssuesReturnsTab,
	ReceiptTab,
	ReservationsTab,
} from "#/features/production-orders/components/order-tabs";
import { ReserveDialog } from "#/features/production-orders/components/reserve-dialog";
import { ReturnDialog } from "#/features/production-orders/components/return-dialog";
import { orderStatusMap } from "#/features/production-orders/constants";
import { productionOrderDetailQueryOptions } from "#/features/production-orders/queries";
import { WeighingTab } from "#/features/weighing/components/weighing-tab";
import { formatDate, formatNumber } from "#/lib/format";

const TABS = [
	"info",
	"materials",
	"weighing",
	"process",
	"reservations",
	"issues",
	"receipt",
	"dossier",
] as const;
type Tab = (typeof TABS)[number];

export const Route = createFileRoute(
	"/_adminLayout/production-orders/$orderId",
)({
	validateSearch: z.object({
		tab: z.enum(TABS).optional().catch(undefined),
	}),
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "PRODUCTION_ORDER_VIEW"),
	loader: ({ context, params }) =>
		context.queryClient.ensureQueryData(
			productionOrderDetailQueryOptions(params.orderId),
		),
	component: ProductionOrderDetailPage,
});

type DialogKind = "reserve" | "return" | "complete" | null;

function ProductionOrderDetailPage() {
	const { orderId } = Route.useParams();
	const search = Route.useSearch();
	const navigate = Route.useNavigate();
	const { data: order } = useSuspenseQuery(
		productionOrderDetailQueryOptions(orderId),
	);
	const canViewBom = usePermission("BOM_VIEW");
	const canViewDossier = usePermission("STOCK_VIEW");
	const [dialog, setDialog] = useState<DialogKind>(null);
	const openChange = (kind: DialogKind) => (open: boolean) =>
		setDialog(open ? kind : null);
	const showWeighing =
		order.production_type === "COMPOUNDING" && order.status !== "DRAFT";
	const hidden =
		(search.tab === "dossier" && !canViewDossier) ||
		(search.tab === "weighing" && !showWeighing);
	const wanted = hidden ? undefined : search.tab;
	const tab: Tab = wanted ?? (order.status === "DRAFT" ? "info" : "materials");

	return (
		<div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6">
			<PageHeader
				crumb={order.order_number}
				back={{ to: "/production-orders", label: "Lệnh sản xuất" }}
				title={
					<span className="flex flex-wrap items-center gap-3">
						<span className="font-mono">{order.order_number}</span>
						<StatusBadge status={order.status} map={orderStatusMap} />
						{order.used_expired_lots.length > 0 && (
							<Badge variant="destructive">Có dùng lô hết hạn</Badge>
						)}
					</span>
				}
				description={
					<PartySummary name={order.item.name} code={order.item.code}>
						{productionTypeLabels[order.production_type]} · lô ra{" "}
						<span className="font-mono">{order.batch_no}</span> ·{" "}
						{formatNumber(order.planned_qty)} {order.uom_code} ·{" "}
						{formatDate(order.planned_start)} → {formatDate(order.planned_end)}{" "}
						· công thức{" "}
						{canViewBom ? (
							<Link
								to="/boms/$bomId"
								params={{ bomId: order.bom_id }}
								className="hover:underline"
							>
								v{order.bom_version}
							</Link>
						) : (
							`v${order.bom_version}`
						)}
					</PartySummary>
				}
				actions={
					<OrderActions
						order={order}
						onComplete={() => setDialog("complete")}
						onReserve={() => {
							navigate({ search: { tab: "reservations" }, replace: true });
							setDialog("reserve");
						}}
					/>
				}
			/>

			{order.used_expired_lots.length > 0 && (
				<WarningBox>
					Mẻ này đã dùng lô hết hạn:{" "}
					<span className="font-mono">
						{order.used_expired_lots.join(", ")}
					</span>
					. Lô ra chỉ bán được khi có kết quả kiểm nghiệm đạt, hoặc khi các lô
					trên đã được đánh giá lại đạt.
				</WarningBox>
			)}

			<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
				<Tabs
					value={tab}
					onValueChange={(next) =>
						navigate({ search: { tab: next as Tab }, replace: true })
					}
					className="min-w-0"
				>
					<TabsList className={SCROLL_TABS_LIST}>
						<TabsTrigger value="info">Thông tin</TabsTrigger>
						<TabsTrigger value="materials">Vật tư</TabsTrigger>
						{showWeighing && <TabsTrigger value="weighing">Cân</TabsTrigger>}
						<TabsTrigger value="process">Quy trình</TabsTrigger>
						<TabsTrigger value="reservations">
							Giữ hàng
							{order.reservations.some((r) => r.status === "ACTIVE") &&
								` (${order.reservations.filter((r) => r.status === "ACTIVE").length})`}
						</TabsTrigger>
						<TabsTrigger value="issues">
							Xuất / trả ({order.issues.length + order.returns.length})
						</TabsTrigger>
						<TabsTrigger value="receipt">Thành phẩm</TabsTrigger>
						{canViewDossier && (
							<TabsTrigger value="dossier">Hồ sơ mẻ</TabsTrigger>
						)}
					</TabsList>
					<TabsContent value="info" className="mt-4">
						<OrderHeaderForm key={order.updated_at} order={order} />
					</TabsContent>
					<TabsContent value="materials" className="mt-4">
						<MaterialsTab order={order} />
					</TabsContent>
					{showWeighing && (
						<TabsContent value="weighing" className="mt-4">
							<WeighingTab order={order} />
						</TabsContent>
					)}
					<TabsContent value="process" className="mt-4">
						<Card>
							<CardHeader>
								<CardTitle>Mô tả quy trình sản xuất</CardTitle>
								<CardDescription>
									{order.status === "DRAFT"
										? "Theo công thức hiện tại; khi phát lệnh sẽ giữ lại bản lúc đó."
										: "Bản mô tả của công thức lúc phát lệnh."}
								</CardDescription>
							</CardHeader>
							<CardContent>
								<RichTextView
									value={order.process_doc}
									empty="Công thức chưa có mô tả quy trình."
								/>
							</CardContent>
						</Card>
					</TabsContent>
					<TabsContent value="reservations" className="mt-4">
						<ReservationsTab
							order={order}
							onReserve={() => setDialog("reserve")}
						/>
					</TabsContent>
					<TabsContent value="issues" className="mt-4">
						<IssuesReturnsTab
							order={order}
							onReturn={() => setDialog("return")}
						/>
					</TabsContent>
					<TabsContent value="receipt" className="mt-4">
						<ReceiptTab order={order} />
					</TabsContent>
					{canViewDossier && (
						<TabsContent value="dossier" className="mt-4">
							<DossierTab orderId={order.id} />
						</TabsContent>
					)}
				</Tabs>
				<div className="space-y-6">
					<OrderAuditCard order={order} />
				</div>
			</div>

			<ReserveDialog
				open={dialog === "reserve"}
				onOpenChange={openChange("reserve")}
				order={order}
			/>
			<ReturnDialog
				key={`return:${order.updated_at}`}
				open={dialog === "return"}
				onOpenChange={openChange("return")}
				order={order}
			/>
			{order.status === "IN_PROGRESS" && (
				<CompleteDialog
					key={`complete:${order.updated_at}`}
					open={dialog === "complete"}
					onOpenChange={openChange("complete")}
					order={order}
				/>
			)}
		</div>
	);
}
