import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { BanIcon, CheckCircle2Icon, PackagePlusIcon } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog } from "#/components/common/confirm-dialog";
import { DeleteAction } from "#/components/common/delete-action";
import { PageHeader } from "#/components/common/page-header";
import { StatusBadge } from "#/components/common/status-badge";
import { Button, buttonVariants } from "#/components/ui/button";
import { requirePermission } from "#/features/auth/guards";
import { usePermission } from "#/features/auth/permissions";
import { PoHeaderForm } from "#/features/purchase-orders/components/po-header-form";
import { PoLinesCard } from "#/features/purchase-orders/components/po-lines-card";
import {
	PoHistoryCard,
	PoReceiptsCard,
} from "#/features/purchase-orders/components/po-side-cards";
import { isOpenPo, poStatusMap } from "#/features/purchase-orders/constants";
import { usePoMutations } from "#/features/purchase-orders/hooks";
import { poDetailQueryOptions } from "#/features/purchase-orders/queries";
import { formatDate, formatMoney } from "#/lib/format";
import { runAction } from "#/lib/run-action";

export const Route = createFileRoute("/_adminLayout/purchase-orders/$poId")({
	beforeLoad: ({ context, location }) =>
		requirePermission(context.queryClient, location, "PURCHASE_ORDER_VIEW"),
	loader: ({ context, params }) =>
		context.queryClient.ensureQueryData(poDetailQueryOptions(params.poId)),
	component: PurchaseOrderDetailPage,
});

function PurchaseOrderDetailPage() {
	const { poId } = Route.useParams();
	const navigate = useNavigate();
	const { data: po } = useSuspenseQuery(poDetailQueryOptions(poId));
	const canConfirm = usePermission("PURCHASE_ORDER_CONFIRM");
	const canDelete = usePermission("PURCHASE_ORDER_DELETE");
	const canReceive = usePermission("GOODS_RECEIPT_CREATE");
	const { confirm, cancel, remove } = usePoMutations(po.id);
	const [dialog, setDialog] = useState<"confirm" | "cancel" | null>(null);

	const isDraft = po.status === "DRAFT";
	// Nháp: chỉ xoá. Đã xác nhận mà chưa có phiếu nhập: chỉ huỷ (BE vẫn cho huỷ nháp, UI không mở)
	const cancellable = po.status === "CONFIRMED" && po.receipts.length === 0;

	return (
		<div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6">
			<PageHeader
				crumb={po.po_number}
				back={{ to: "/purchase-orders", label: "Phiếu mua hàng" }}
				title={
					<span className="flex flex-wrap items-center gap-3">
						<span className="font-mono">{po.po_number}</span>
						<StatusBadge status={po.status} map={poStatusMap} />
					</span>
				}
				description={
					<span>
						{po.vendor.code} — {po.vendor.name} · Ngày đặt{" "}
						{formatDate(po.order_date)} ·{" "}
						<span className="font-medium text-foreground">
							{formatMoney(po.total_amount, po.currency)}
						</span>
					</span>
				}
				actions={
					<>
						{isDraft && canDelete && (
							<DeleteAction
								variant="outline"
								label="Xoá phiếu"
								title={`Xoá phiếu nháp ${po.po_number}?`}
								description="Xoá phiếu kèm toàn bộ dòng hàng. Thao tác này không hoàn tác được."
								successMessage="Đã xoá phiếu"
								onDelete={() => remove.mutateAsync()}
								onDeleted={() =>
									navigate({ to: "/purchase-orders", replace: true })
								}
							/>
						)}
						{canConfirm && cancellable && (
							<Button variant="outline" onClick={() => setDialog("cancel")}>
								<BanIcon />
								Huỷ phiếu
							</Button>
						)}
						{canReceive && isOpenPo(po.status) && (
							<Link
								to="/goods-receipts/new"
								search={{ po_id: po.id }}
								className={buttonVariants()}
							>
								<PackagePlusIcon />
								Tạo phiếu nhập
							</Link>
						)}
						{canConfirm && isDraft && (
							<Button
								disabled={po.lines.length === 0}
								title={
									po.lines.length === 0 ? "Phiếu chưa có dòng nào" : undefined
								}
								onClick={() => setDialog("confirm")}
							>
								<CheckCircle2Icon />
								Xác nhận phiếu
							</Button>
						)}
					</>
				}
			/>

			<div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
				<div className="min-w-0 space-y-6">
					<PoLinesCard po={po} />
					{/* key: nạp lại form khi phiếu đổi (lưu, xác nhận, huỷ) */}
					<PoHeaderForm key={po.updated_at} po={po} />
				</div>
				<div className="space-y-6">
					<PoReceiptsCard po={po} />
					<PoHistoryCard po={po} />
				</div>
			</div>

			<ConfirmDialog
				open={dialog === "confirm"}
				onOpenChange={(open) => setDialog(open ? "confirm" : null)}
				title={`Xác nhận phiếu ${po.po_number}?`}
				description={`Tổng tiền ${formatMoney(po.total_amount, po.currency)} cho ${po.lines.length} dòng hàng. Sau khi xác nhận chỉ sửa được ngày giao dự kiến và ghi chú; phiếu sẵn sàng để nhập kho.`}
				confirmLabel="Xác nhận phiếu"
				onConfirm={() =>
					runAction(() => confirm.mutateAsync(), "Đã xác nhận phiếu")
				}
			/>
			<ConfirmDialog
				open={dialog === "cancel"}
				onOpenChange={(open) => setDialog(open ? "cancel" : null)}
				title={`Huỷ phiếu ${po.po_number}?`}
				description="Phiếu đã huỷ không sửa, không nhập kho được nữa."
				confirmLabel="Huỷ phiếu"
				cancelLabel="Không huỷ"
				destructive
				reason="required"
				reasonLabel="Lý do huỷ"
				reasonMaxLength={500}
				onConfirm={(reason) =>
					runAction(() => cancel.mutateAsync(reason), "Đã huỷ phiếu")
				}
			/>
		</div>
	);
}
