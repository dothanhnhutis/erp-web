import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { BanIcon, CheckCheckIcon, SendIcon, Undo2Icon } from "lucide-react";
import { useState } from "react";
import { isStaleError } from "#/api/api";
import type { CustomerReceiptDetail } from "#/api/customer-receipt-api";
import { ConfirmDialog } from "#/components/common/confirm-dialog";
import { DeleteAction } from "#/components/common/delete-action";
import { Button } from "#/components/ui/button";
import { usePermission } from "#/features/auth/permissions";
import { authQueryOptions } from "#/features/auth/queries";
import { dec } from "#/lib/decimal";
import { formatMoney } from "#/lib/format";
import { runAction } from "#/lib/run-action";
import { useReceiptMutations } from "../hooks";

type Dialog = "submit" | "approve" | "reject" | "cancel" | null;

export function CrActions({
	receipt,
	dirty,
}: {
	receipt: CustomerReceiptDetail;
	dirty: boolean;
}) {
	const navigate = useNavigate();
	const canUpdate = usePermission("CUSTOMER_RECEIPT_UPDATE");
	const canDelete = usePermission("CUSTOMER_RECEIPT_DELETE");
	const canApprove = usePermission("CUSTOMER_RECEIPT_APPROVE");
	const { data: me } = useQuery(authQueryOptions);
	const { submit, approve, reject, cancel, remove } = useReceiptMutations(
		receipt.id,
	);
	const [dialog, setDialog] = useState<Dialog>(null);
	const [reviewed, setReviewed] = useState(receipt);
	const openChange = (name: Dialog) => (open: boolean) =>
		setDialog(open ? name : null);
	const review = (name: Dialog) => {
		setReviewed(receipt);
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
		(me.id === receipt.created_by.id || me.id === receipt.submitted_by?.id);
	const summary = `Thu ${formatMoney(reviewed.amount, reviewed.currency)} của ${reviewed.customer.name}: ${
		reviewed.allocations.length > 0
			? `trừ ${reviewed.allocations.length} chứng từ ${formatMoney(reviewed.allocated_amount, reviewed.currency)}`
			: "chưa phân bổ vào chứng từ nào"
	}${
		dec.sign(reviewed.unallocated_amount) > 0
			? `, khách trả trước ${formatMoney(reviewed.unallocated_amount, reviewed.currency)}`
			: ""
	}.`;

	return (
		<>
			{receipt.status === "DRAFT" && canDelete && (
				<DeleteAction
					variant="outline"
					label="Xoá phiếu"
					title={`Xoá phiếu thu nháp ${receipt.receipt_number}?`}
					description="Xoá phiếu kèm toàn bộ phân bổ. Thao tác này không hoàn tác được."
					successMessage="Đã xoá phiếu thu"
					onDelete={() => remove.mutateAsync()}
					onDeleted={() =>
						navigate({ to: "/customer-receipts", replace: true })
					}
				/>
			)}
			{receipt.status === "DRAFT" && canUpdate && (
				<Button
					disabled={dirty}
					title={
						dirty ? "Lưu thông tin phiếu thu trước khi gửi duyệt" : undefined
					}
					onClick={() => review("submit")}
				>
					<SendIcon />
					Gửi duyệt
				</Button>
			)}
			{receipt.status === "PENDING_APPROVAL" && canApprove && (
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
			{receipt.status === "POSTED" && canApprove && (
				<Button variant="outline" onClick={() => setDialog("cancel")}>
					<BanIcon />
					Huỷ phiếu thu
				</Button>
			)}

			<ConfirmDialog
				open={dialog === "submit"}
				onOpenChange={openChange("submit")}
				title={`Gửi duyệt phiếu thu ${receipt.receipt_number}?`}
				description={`${summary} Trong lúc chờ duyệt không sửa được phiếu.`}
				confirmLabel="Gửi duyệt"
				onConfirm={() =>
					guarded(
						() => submit.mutateAsync(reviewed.revision),
						"Đã gửi duyệt phiếu thu",
					)
				}
			/>
			<ConfirmDialog
				open={dialog === "approve"}
				onOpenChange={openChange("approve")}
				title={`Duyệt phiếu thu ${receipt.receipt_number}?`}
				description={`${summary} Công nợ của khách hàng giảm ngay khi duyệt.`}
				confirmLabel="Duyệt thu"
				onConfirm={() =>
					guarded(
						() => approve.mutateAsync(reviewed.revision),
						"Đã duyệt phiếu thu",
					)
				}
			/>
			<ConfirmDialog
				open={dialog === "reject"}
				onOpenChange={openChange("reject")}
				title={`Trả lại phiếu thu ${receipt.receipt_number}?`}
				description="Phiếu về trạng thái nháp để người lập sửa rồi gửi duyệt lại."
				confirmLabel="Trả lại"
				reason="required"
				reasonLabel="Lý do trả lại"
				onConfirm={(reason) =>
					runAction(() => reject.mutateAsync(reason), "Đã trả lại phiếu thu")
				}
			/>
			<ConfirmDialog
				open={dialog === "cancel"}
				onOpenChange={openChange("cancel")}
				title={`Huỷ phiếu thu ${receipt.receipt_number}?`}
				description="Các chứng từ đã thu bằng phiếu này tăng lại số còn nợ. Phiếu đã huỷ không khôi phục được."
				confirmLabel="Huỷ phiếu thu"
				cancelLabel="Không huỷ"
				destructive
				reason="required"
				reasonLabel="Lý do huỷ"
				onConfirm={(reason) =>
					runAction(() => cancel.mutateAsync(reason), "Đã huỷ phiếu thu")
				}
			/>
		</>
	);
}
