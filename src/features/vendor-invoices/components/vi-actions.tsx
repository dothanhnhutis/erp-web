import { useQuery } from "@tanstack/react-query";
import { BanIcon, CheckCheckIcon, SendIcon, Undo2Icon } from "lucide-react";
import { useState } from "react";
import type {
	InvoiceMatch,
	VendorInvoiceDetail,
} from "#/api/vendor-invoice-api";
import { ConfirmDialog } from "#/components/common/confirm-dialog";
import { DeleteAction } from "#/components/common/delete-action";
import { Button } from "#/components/ui/button";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import { authQueryOptions } from "#/features/auth/queries";
import { formatMoney } from "#/lib/format";
import { runAction } from "#/lib/run-action";
import { useVendorInvoiceMutations } from "../hooks";

type Dialog = "post" | "approve" | "reject" | "cancel" | null;

/**
 * Hành động theo trạng thái hoá đơn:
 * - Nháp: Xoá / Gửi ghi sổ (khớp → ghi sổ; lệch → chờ duyệt, hoặc ghi sổ luôn nếu người
 *   gửi có quyền duyệt và khác người lập).
 * - Chờ duyệt: Trả lại (về nháp, bắt lý do) / Duyệt (người duyệt khác người lập).
 * - Đã ghi sổ: Huỷ (điều chỉnh giá vốn ngược, bắt lý do).
 */
export function ViActions({
	invoice,
	match,
	onDeleted,
}: {
	invoice: VendorInvoiceDetail;
	match: InvoiceMatch | undefined;
	onDeleted: () => void;
}) {
	const canPost = usePermission("VENDOR_INVOICE_POST");
	const canApprove = usePermission("VENDOR_INVOICE_APPROVE");
	const canDelete = usePermission("VENDOR_INVOICE_DELETE");
	const { data: me } = useQuery(authQueryOptions);
	const isCreator = me?.id === invoice.created_by.id;
	const { post, approve, reject, cancel, remove } = useVendorInvoiceMutations(
		invoice.id,
	);
	const [dialog, setDialog] = useState<Dialog>(null);
	const openChange = (name: Dialog) => (open: boolean) =>
		setDialog(open ? name : null);

	const goodsCount = invoice.lines.filter(
		(l) => l.line_type === "GOODS",
	).length;
	const postBlockedReason =
		goodsCount === 0
			? "Hoá đơn chưa có dòng hàng nào"
			: match?.blocked
				? "Có dòng vi phạm khi đối chiếu — xem bảng đối chiếu"
				: undefined;
	const variance = match?.match_status === "VARIANCE";
	const postsDirectly = !variance || (canApprove && !isCreator);
	const total = formatMoney(invoice.total_amount, invoice.currency);

	return (
		<>
			{invoice.status === "DRAFT" && canDelete && (
				<DeleteAction
					variant="outline"
					label="Xoá hoá đơn"
					title={`Xoá hoá đơn nháp ${invoice.invoice_number}?`}
					description="Xoá hoá đơn kèm toàn bộ dòng và file. Thao tác này không hoàn tác được."
					successMessage="Đã xoá hoá đơn"
					onDelete={() => remove.mutateAsync()}
					onDeleted={onDeleted}
				/>
			)}
			{invoice.status === "DRAFT" && canPost && (
				<Button
					disabled={!!postBlockedReason}
					title={postBlockedReason}
					onClick={() => setDialog("post")}
				>
					<SendIcon />
					Gửi ghi sổ
				</Button>
			)}
			{invoice.status === "PENDING_APPROVAL" && canApprove && (
				<>
					<Button variant="outline" onClick={() => setDialog("reject")}>
						<Undo2Icon />
						Trả lại
					</Button>
					<Button
						disabled={isCreator}
						title={
							isCreator ? "Người duyệt phải khác người lập hoá đơn" : undefined
						}
						onClick={() => setDialog("approve")}
					>
						<CheckCheckIcon />
						Duyệt
					</Button>
				</>
			)}
			{invoice.status === "POSTED" && canPost && (
				<Button variant="outline" onClick={() => setDialog("cancel")}>
					<BanIcon />
					Huỷ hoá đơn
				</Button>
			)}

			<ConfirmDialog
				open={dialog === "post"}
				onOpenChange={openChange("post")}
				title={`Gửi ghi sổ hoá đơn ${invoice.invoice_number}?`}
				description={
					postsDirectly
						? `Hoá đơn ${total} sẽ được ghi sổ: giá vốn các lô được điều chỉnh theo chênh lệch giá, tỉ giá và phí vào giá vốn. Sau đó chỉ huỷ được, không sửa dòng.`
						: `Hoá đơn có lệch so với phiếu nhập / PO nên sẽ chuyển sang chờ duyệt. Người có quyền duyệt (khác bạn) duyệt thì hoá đơn mới được ghi sổ.`
				}
				confirmLabel={postsDirectly ? "Ghi sổ" : "Gửi duyệt"}
				onConfirm={() =>
					runAction(async () => {
						const { data } = await post.mutateAsync();
						toast.add({
							type: "success",
							title:
								data.status === "POSTED"
									? "Đã ghi sổ hoá đơn"
									: "Đã gửi duyệt hoá đơn (có lệch)",
						});
					})
				}
			/>
			<ConfirmDialog
				open={dialog === "approve"}
				onOpenChange={openChange("approve")}
				title={`Duyệt hoá đơn ${invoice.invoice_number}?`}
				description="Chấp nhận phần lệch và ghi sổ: giá vốn các lô được điều chỉnh theo hoá đơn."
				confirmLabel="Duyệt và ghi sổ"
				onConfirm={() =>
					runAction(() => approve.mutateAsync(), "Đã duyệt và ghi sổ hoá đơn")
				}
			/>
			<ConfirmDialog
				open={dialog === "reject"}
				onOpenChange={openChange("reject")}
				title={`Trả lại hoá đơn ${invoice.invoice_number}?`}
				description="Hoá đơn về trạng thái nháp để người lập sửa lại rồi gửi ghi sổ lần nữa."
				confirmLabel="Trả lại"
				cancelLabel="Không"
				reason="required"
				reasonLabel="Lý do trả lại"
				reasonMaxLength={500}
				onConfirm={(reason) =>
					runAction(() => reject.mutateAsync(reason), "Đã trả lại hoá đơn")
				}
			/>
			<ConfirmDialog
				open={dialog === "cancel"}
				onOpenChange={openChange("cancel")}
				title={`Huỷ hoá đơn ${invoice.invoice_number}?`}
				description="Huỷ hoá đơn ghi bút toán điều chỉnh giá vốn ngược cho các lô và trả lại lượng chưa lập hoá đơn cho phiếu nhập."
				confirmLabel="Huỷ hoá đơn"
				cancelLabel="Không huỷ"
				destructive
				reason="required"
				reasonLabel="Lý do huỷ"
				reasonMaxLength={500}
				onConfirm={(reason) =>
					runAction(() => cancel.mutateAsync(reason), "Đã huỷ hoá đơn")
				}
			/>
		</>
	);
}
