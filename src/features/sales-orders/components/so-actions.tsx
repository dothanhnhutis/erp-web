import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import {
	ArchiveIcon,
	BanIcon,
	CheckCircle2Icon,
	PackageMinusIcon,
	RotateCcwIcon,
} from "lucide-react";
import { useState } from "react";
import { isStaleError } from "#/api/api";
import type { SalesOrderDetail } from "#/api/sales-order-api";
import { ConfirmDialog } from "#/components/common/confirm-dialog";
import { DeleteAction } from "#/components/common/delete-action";
import { Button, buttonVariants } from "#/components/ui/button";
import { usePermission } from "#/features/auth/permissions";
import { formatMoney } from "#/lib/format";
import { runAction } from "#/lib/run-action";
import { isOpenSo } from "../constants";
import { draftIssues, hasRemaining } from "../delivery";
import { useSoMutations } from "../hooks";
import { soAvailabilityQueryOptions } from "../queries";
import { SoShortage } from "./so-shortage";

type Dialog = "confirm" | "cancel" | "close" | "reopen" | null;

export function SoActions({
	so,
	dirty,
}: {
	so: SalesOrderDetail;
	dirty: boolean;
}) {
	const navigate = useNavigate();
	const canConfirm = usePermission("SALES_ORDER_CONFIRM");
	const canDelete = usePermission("SALES_ORDER_DELETE");
	const canIssue = usePermission("STOCK_ISSUE_CREATE");
	const { confirm, cancel, close, reopen, remove } = useSoMutations(so.id);
	const [dialog, setDialog] = useState<Dialog>(null);
	const [reviewed, setReviewed] = useState(so.revision);
	const openChange = (name: Dialog) => (open: boolean) =>
		setDialog(open ? name : null);

	const isDraft = so.status === "DRAFT";
	const availability = useQuery({
		...soAvailabilityQueryOptions(so.id),
		enabled: isDraft && dialog === "confirm",
	});
	const drafts = draftIssues(so);
	const draftReason =
		drafts.length > 0
			? `Còn phiếu xuất nháp ${drafts.map((i) => i.issue_number).join(", ")}: ghi sổ hoặc xoá trước`
			: undefined;
	const confirmReason =
		so.lines.length === 0
			? "Đơn chưa có dòng nào"
			: dirty
				? "Lưu thông tin đơn trước khi xác nhận"
				: undefined;

	return (
		<>
			{isDraft && canDelete && (
				<DeleteAction
					variant="outline"
					label="Xoá đơn"
					title={`Xoá đơn nháp ${so.so_number}?`}
					description="Xoá đơn kèm toàn bộ dòng hàng. Thao tác này không hoàn tác được."
					successMessage="Đã xoá đơn"
					onDelete={() => remove.mutateAsync()}
					onDeleted={() => navigate({ to: "/sales-orders", replace: true })}
				/>
			)}
			{canConfirm && so.status === "CONFIRMED" && (
				<Button
					variant="outline"
					disabled={!!draftReason}
					title={draftReason}
					onClick={() => setDialog("cancel")}
				>
					<BanIcon />
					Huỷ đơn
				</Button>
			)}
			{canConfirm && so.status === "PARTIALLY_DELIVERED" && (
				<Button
					variant="outline"
					disabled={!!draftReason}
					title={draftReason}
					onClick={() => setDialog("close")}
				>
					<ArchiveIcon />
					Đóng đơn
				</Button>
			)}
			{canConfirm && so.status === "CLOSED" && (
				<Button variant="outline" onClick={() => setDialog("reopen")}>
					<RotateCcwIcon />
					Mở lại đơn
				</Button>
			)}
			{canIssue && isOpenSo(so.status) && hasRemaining(so) && (
				<Link
					to="/stock-issues/new"
					search={{ sales_order_id: so.id }}
					className={buttonVariants()}
				>
					<PackageMinusIcon />
					Tạo phiếu xuất
				</Link>
			)}
			{canConfirm && isDraft && (
				<Button
					disabled={!!confirmReason}
					title={confirmReason}
					onClick={() => {
						setReviewed(so.revision);
						setDialog("confirm");
					}}
				>
					<CheckCircle2Icon />
					Xác nhận đơn
				</Button>
			)}

			<ConfirmDialog
				open={dialog === "confirm"}
				onOpenChange={openChange("confirm")}
				title={`Xác nhận đơn ${so.so_number}?`}
				description={`Tổng tiền ${formatMoney(so.total_amount, so.currency)} cho ${so.lines.length} dòng hàng. Sau khi xác nhận chỉ sửa được ngày giao dự kiến và ghi chú; đơn sẵn sàng để xuất kho.`}
				confirmLabel="Xác nhận đơn"
				onConfirm={async () => {
					try {
						await runAction(
							() => confirm.mutateAsync(reviewed),
							"Đã xác nhận đơn",
						);
					} catch (error) {
						if (isStaleError(error)) setDialog(null);
						throw error;
					}
				}}
			>
				<SoShortage so={so} availability={availability} showEnough />
			</ConfirmDialog>
			<ConfirmDialog
				open={dialog === "cancel"}
				onOpenChange={openChange("cancel")}
				title={`Huỷ đơn ${so.so_number}?`}
				description="Đơn đã huỷ không sửa, không xuất kho được nữa."
				confirmLabel="Huỷ đơn"
				cancelLabel="Không huỷ"
				destructive
				reason="required"
				reasonLabel="Lý do huỷ"
				reasonMaxLength={500}
				onConfirm={(reason) =>
					runAction(() => cancel.mutateAsync(reason), "Đã huỷ đơn")
				}
			/>
			<ConfirmDialog
				open={dialog === "close"}
				onOpenChange={openChange("close")}
				title={`Đóng đơn ${so.so_number}?`}
				description="Dùng khi không giao phần còn lại nữa. Đơn đã đóng không xuất thêm hàng được; có thể mở lại."
				confirmLabel="Đóng đơn"
				cancelLabel="Không đóng"
				reason="required"
				reasonLabel="Lý do đóng"
				reasonMaxLength={500}
				onConfirm={(reason) =>
					runAction(() => close.mutateAsync(reason), "Đã đóng đơn")
				}
			/>
			<ConfirmDialog
				open={dialog === "reopen"}
				onOpenChange={openChange("reopen")}
				title={`Mở lại đơn ${so.so_number}?`}
				description="Đơn xuất kho tiếp được cho phần còn lại."
				confirmLabel="Mở lại đơn"
				onConfirm={() => runAction(() => reopen.mutateAsync(), "Đã mở lại đơn")}
			/>
		</>
	);
}
