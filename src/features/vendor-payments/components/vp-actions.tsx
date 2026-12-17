import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { BanIcon, CheckCheckIcon, SendIcon, Undo2Icon } from "lucide-react";
import { useState } from "react";
import { isStaleError } from "#/api/api";
import type { VendorPaymentDetail } from "#/api/vendor-payment-api";
import { ConfirmDialog } from "#/components/common/confirm-dialog";
import { DeleteAction } from "#/components/common/delete-action";
import { Button } from "#/components/ui/button";
import { usePermission } from "#/features/auth/permissions";
import { authQueryOptions } from "#/features/auth/queries";
import { dec } from "#/lib/decimal";
import { formatMoney } from "#/lib/format";
import { runAction } from "#/lib/run-action";
import { usePaymentMutations } from "../hooks";

type Dialog = "submit" | "approve" | "reject" | "cancel" | null;

export function VpActions({
	payment,
	dirty,
}: {
	payment: VendorPaymentDetail;
	dirty: boolean;
}) {
	const navigate = useNavigate();
	const canUpdate = usePermission("VENDOR_PAYMENT_UPDATE");
	const canDelete = usePermission("VENDOR_PAYMENT_DELETE");
	const canApprove = usePermission("VENDOR_PAYMENT_APPROVE");
	const { data: me } = useQuery(authQueryOptions);
	const { submit, approve, reject, cancel, remove } = usePaymentMutations(
		payment.id,
	);
	const [dialog, setDialog] = useState<Dialog>(null);
	const [reviewed, setReviewed] = useState(payment);
	const openChange = (name: Dialog) => (open: boolean) =>
		setDialog(open ? name : null);
	const review = (name: Dialog) => {
		setReviewed(payment);
		setDialog(name);
	};
	const guarded = async (action: () => Promise<unknown>, success: string) => {
		try {
			await runAction(action, success);
		} catch (error) {
			if (isStaleError(error)) setDialog(null);
			throw error;
		}
	};

	const isOwn =
		!!me &&
		(me.id === payment.created_by.id || me.id === payment.submitted_by?.id);
	const summary = `Chi ${formatMoney(reviewed.amount, reviewed.currency)} cho ${reviewed.vendor.name}: ${
		reviewed.allocations.length > 0
			? `trả ${reviewed.allocations.length} hoá đơn ${formatMoney(reviewed.allocated_amount, reviewed.currency)}`
			: "chưa phân bổ vào hoá đơn nào"
	}${
		dec.sign(reviewed.unallocated_amount) > 0
			? `, trả trước ${formatMoney(reviewed.unallocated_amount, reviewed.currency)}`
			: ""
	}.`;

	return (
		<>
			{payment.status === "DRAFT" && canDelete && (
				<DeleteAction
					variant="outline"
					label="Xoá phiếu"
					title={`Xoá phiếu chi nháp ${payment.payment_number}?`}
					description="Xoá phiếu kèm toàn bộ phân bổ. Thao tác này không hoàn tác được."
					successMessage="Đã xoá phiếu chi"
					onDelete={() => remove.mutateAsync()}
					onDeleted={() => navigate({ to: "/vendor-payments", replace: true })}
				/>
			)}
			{payment.status === "DRAFT" && canUpdate && (
				<Button
					disabled={dirty}
					title={
						dirty ? "Lưu thông tin phiếu chi trước khi gửi duyệt" : undefined
					}
					onClick={() => review("submit")}
				>
					<SendIcon />
					Gửi duyệt
				</Button>
			)}
			{payment.status === "PENDING_APPROVAL" && canApprove && (
				<>
					<Button variant="outline" onClick={() => setDialog("reject")}>
						<Undo2Icon />
						Trả lại
					</Button>
					<Button
						disabled={isOwn}
						title={
							isOwn
								? "Người duyệt phải khác người lập và người gửi duyệt"
								: undefined
						}
						onClick={() => review("approve")}
					>
						<CheckCheckIcon />
						Duyệt
					</Button>
				</>
			)}
			{payment.status === "POSTED" && canApprove && (
				<Button variant="outline" onClick={() => setDialog("cancel")}>
					<BanIcon />
					Huỷ phiếu chi
				</Button>
			)}

			<ConfirmDialog
				open={dialog === "submit"}
				onOpenChange={openChange("submit")}
				title={`Gửi duyệt phiếu chi ${payment.payment_number}?`}
				description={`${summary} Trong lúc chờ duyệt không sửa được phiếu.`}
				confirmLabel="Gửi duyệt"
				onConfirm={() =>
					guarded(
						() => submit.mutateAsync(reviewed.revision),
						"Đã gửi duyệt phiếu chi",
					)
				}
			/>
			<ConfirmDialog
				open={dialog === "approve"}
				onOpenChange={openChange("approve")}
				title={`Duyệt phiếu chi ${payment.payment_number}?`}
				description={`${summary} Công nợ của nhà cung cấp giảm ngay khi duyệt.`}
				confirmLabel="Duyệt chi"
				onConfirm={() =>
					guarded(
						() => approve.mutateAsync(reviewed.revision),
						"Đã duyệt phiếu chi",
					)
				}
			/>
			<ConfirmDialog
				open={dialog === "reject"}
				onOpenChange={openChange("reject")}
				title={`Trả lại phiếu chi ${payment.payment_number}?`}
				description="Phiếu về trạng thái nháp để người lập sửa rồi gửi duyệt lại."
				confirmLabel="Trả lại"
				reason="required"
				reasonLabel="Lý do trả lại"
				onConfirm={(reason) =>
					runAction(() => reject.mutateAsync(reason), "Đã trả lại phiếu chi")
				}
			/>
			<ConfirmDialog
				open={dialog === "cancel"}
				onOpenChange={openChange("cancel")}
				title={`Huỷ phiếu chi ${payment.payment_number}?`}
				description="Các hoá đơn đã trả bằng phiếu này tăng lại số còn nợ. Phiếu đã huỷ không khôi phục được."
				confirmLabel="Huỷ phiếu chi"
				cancelLabel="Không huỷ"
				destructive
				reason="required"
				reasonLabel="Lý do huỷ"
				onConfirm={(reason) =>
					runAction(() => cancel.mutateAsync(reason), "Đã huỷ phiếu chi")
				}
			/>
		</>
	);
}
