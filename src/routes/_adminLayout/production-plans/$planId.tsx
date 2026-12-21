import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { BanIcon, LockIcon } from "lucide-react";
import { useState } from "react";
import globalServices from "#/api/global";
import type { ProductionPlanDetail } from "#/api/production-plan-api";
import type { PoStatus } from "#/api/purchase-order-api";
import {
	AuditTimelineCard,
	auditEvent,
} from "#/components/common/audit-timeline";
import { ConfirmDialog } from "#/components/common/confirm-dialog";
import { DeleteAction } from "#/components/common/delete-action";
import { ExportButton } from "#/components/common/export-button";
import { PageHeader } from "#/components/common/page-header";
import { StatusBadge } from "#/components/common/status-badge";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "#/components/ui/table";
import { requirePermission } from "#/features/auth/guards";
import { usePermission } from "#/features/auth/permissions";
import { PlanEditor } from "#/features/production-plans/components/plan-editor";
import { PlanRequirements } from "#/features/production-plans/components/plan-requirements";
import { planStatusMap } from "#/features/production-plans/constants";
import { usePlanMutations } from "#/features/production-plans/hooks";
import { planDetailQueryOptions } from "#/features/production-plans/queries";
import { poStatusMap } from "#/features/purchase-orders/constants";
import { formatDate, formatNumber } from "#/lib/format";
import { runAction } from "#/lib/run-action";

export const Route = createFileRoute("/_adminLayout/production-plans/$planId")({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "PRODUCTION_ORDER_VIEW"),
	loader: ({ context, params }) =>
		context.queryClient.ensureQueryData(planDetailQueryOptions(params.planId)),
	component: ProductionPlanDetailPage,
});

type Dialog = "confirm" | "cancel" | null;

function ProductionPlanDetailPage() {
	const { planId } = Route.useParams();
	const navigate = useNavigate();
	const { data: plan } = useSuspenseQuery(planDetailQueryOptions(planId));
	const canEdit = usePermission("PRODUCTION_ORDER_CREATE");
	const { confirm, cancel, remove } = usePlanMutations(plan.id);
	const [dialog, setDialog] = useState<Dialog>(null);
	const isDraft = plan.status === "DRAFT";

	return (
		<div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6">
			<PageHeader
				crumb={plan.plan_number}
				back={{ to: "/production-plans", label: "Kế hoạch sản xuất" }}
				title={
					<span className="flex flex-wrap items-center gap-3">
						{plan.title ?? "Kế hoạch sản xuất"}
						<span className="font-mono text-muted-foreground">
							{plan.plan_number}
						</span>
						<StatusBadge status={plan.status} map={planStatusMap} />
					</span>
				}
				description={
					plan.first_date
						? `Sản xuất từ ${formatDate(plan.first_date)} · ${plan.line_count} sản phẩm`
						: undefined
				}
				actions={
					<>
						<ExportButton
							fetchFile={() => globalServices.productionPlan.export(plan.id)}
						/>
						{isDraft && canEdit && (
							<>
								<DeleteAction
									variant="outline"
									label="Xoá"
									title={`Xoá kế hoạch nháp ${plan.plan_number}?`}
									successMessage="Đã xoá kế hoạch"
									onDelete={() => remove.mutateAsync()}
									onDeleted={() =>
										navigate({ to: "/production-plans", replace: true })
									}
								/>
								<Button onClick={() => setDialog("confirm")}>
									<LockIcon />
									Chốt kế hoạch
								</Button>
							</>
						)}
						{plan.status === "CONFIRMED" && canEdit && (
							<Button variant="outline" onClick={() => setDialog("cancel")}>
								<BanIcon />
								Huỷ kế hoạch
							</Button>
						)}
					</>
				}
			/>

			<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
				<div className="min-w-0 space-y-6">
					{isDraft && canEdit ? (
						<PlanEditor key={plan.revision} plan={plan} />
					) : (
						<PlanLinesCard plan={plan} />
					)}
				</div>
				<div className="space-y-6">
					<AuditTimelineCard
						updatedAt={plan.updated_at}
						events={[
							auditEvent("Lập kế hoạch", plan.created_by, plan.created_at),
							auditEvent("Chốt", plan.confirmed_by, plan.confirmed_at, {
								tone: "success",
							}),
							auditEvent("Huỷ", plan.cancelled_by, plan.cancelled_at, {
								tone: "danger",
							}),
						]}
					>
						{plan.notes && (
							<div className="text-sm whitespace-pre-line">{plan.notes}</div>
						)}
					</AuditTimelineCard>
					<Card>
						<CardHeader>
							<CardTitle>Đơn mua từ kế hoạch</CardTitle>
							<CardDescription>
								Đơn nháp được tạo từ danh sách cần mua; vào từng đơn để kiểm tra
								giá rồi xác nhận.
							</CardDescription>
						</CardHeader>
						<CardContent className="space-y-2">
							{plan.purchase_orders.length === 0 ? (
								<p className="text-sm text-muted-foreground">
									Chưa có đơn mua nào.
								</p>
							) : (
								plan.purchase_orders.map((po) => (
									<Link
										key={po.id}
										to="/purchase-orders/$poId"
										params={{ poId: po.id }}
										className="block rounded-xl border px-3 py-2 text-sm hover:bg-muted/50"
									>
										<div className="flex items-center justify-between gap-2">
											<span className="font-mono">{po.po_number}</span>
											<StatusBadge
												status={po.status as PoStatus}
												map={poStatusMap}
											/>
										</div>
										<div className="text-xs text-muted-foreground">
											{po.vendor.code} – {po.vendor.name} · {po.line_count} dòng
										</div>
									</Link>
								))
							)}
						</CardContent>
					</Card>
				</div>
			</div>

			<PlanRequirements plan={plan} />

			<ConfirmDialog
				open={dialog === "confirm"}
				onOpenChange={(open) => setDialog(open ? "confirm" : null)}
				title={`Chốt kế hoạch ${plan.plan_number}?`}
				description="Số liệu tồn kho và danh sách cần mua được giữ cố định tại thời điểm chốt. Sau khi chốt không sửa được kế hoạch, nhưng tạo được đơn mua nháp."
				confirmLabel="Chốt kế hoạch"
				onConfirm={() =>
					runAction(
						() => confirm.mutateAsync(plan.revision),
						"Đã chốt kế hoạch",
					)
				}
			/>
			<ConfirmDialog
				open={dialog === "cancel"}
				onOpenChange={(open) => setDialog(open ? "cancel" : null)}
				title={`Huỷ kế hoạch ${plan.plan_number}?`}
				description="Kế hoạch không dùng nữa. Các đơn mua đã tạo từ kế hoạch vẫn giữ nguyên."
				confirmLabel="Huỷ kế hoạch"
				destructive
				onConfirm={() =>
					runAction(() => cancel.mutateAsync(), "Đã huỷ kế hoạch")
				}
			/>
		</div>
	);
}

function PlanLinesCard({ plan }: { plan: ProductionPlanDetail }) {
	return (
		<Card>
			<CardHeader>
				<CardTitle>Sản phẩm cần sản xuất</CardTitle>
				<CardDescription>
					{plan.include_incoming
						? "Có trừ hàng đang về."
						: "Không trừ hàng đang về."}{" "}
					{plan.include_min_stock
						? "Có mua thêm cho đủ tồn tối thiểu."
						: "Không tính tồn tối thiểu."}
				</CardDescription>
			</CardHeader>
			<CardContent>
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead>#</TableHead>
							<TableHead>Hàng</TableHead>
							<TableHead>Công thức</TableHead>
							<TableHead className="text-right">Số lượng</TableHead>
							<TableHead>Ngày dự kiến</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{plan.lines.map((l) => (
							<TableRow key={l.id}>
								<TableCell>{l.line_no}</TableCell>
								<TableCell>
									<div className="font-mono text-sm">{l.item.code}</div>
									<div className="text-xs text-muted-foreground">
										{l.item.name}
									</div>
									{l.notes && (
										<div className="text-xs text-muted-foreground">
											{l.notes}
										</div>
									)}
								</TableCell>
								<TableCell>
									<Link
										to="/boms/$bomId"
										params={{ bomId: l.bom.id }}
										className="font-mono text-sm hover:underline"
									>
										v{l.bom.version}
									</Link>
								</TableCell>
								<TableCell className="text-right whitespace-nowrap tabular-nums">
									{formatNumber(l.qty)} {l.uom_code}
								</TableCell>
								<TableCell className="whitespace-nowrap">
									{formatDate(l.planned_date)}
								</TableCell>
							</TableRow>
						))}
					</TableBody>
				</Table>
			</CardContent>
		</Card>
	);
}
