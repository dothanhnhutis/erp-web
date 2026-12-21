import { Link } from "@tanstack/react-router";
import { BanIcon, BookCheckIcon, ReceiptTextIcon } from "lucide-react";
import { useState } from "react";
import { isStaleError } from "#/api/api";
import type { CustomerInvoiceDetail } from "#/api/customer-invoice-api";
import { ConfirmDialog } from "#/components/common/confirm-dialog";
import { DeleteAction } from "#/components/common/delete-action";
import { Button, buttonVariants } from "#/components/ui/button";
import { usePermission } from "#/features/auth/permissions";
import { formatMoney } from "#/lib/format";
import { runAction } from "#/lib/run-action";
import { postBlockedReason } from "../ci-form";
import { docTitle } from "../constants";
import { useCustomerInvoiceMutations } from "../hooks";

type Dialog = "post" | "cancel" | null;

function postDescription(invoice: CustomerInvoiceDetail) {
	const total = formatMoney(invoice.total_amount, invoice.currency);
	switch (invoice.kind) {
		case "INVOICE":
			return `Hoá đơn ${total} được ghi vào công nợ của ${invoice.customer.name}. Sau đó không sửa được, chỉ huỷ được.`;
		case "OPENING":
			return `Số dư nợ đầu kỳ ${total} được ghi vào công nợ của ${invoice.customer.name}. Sau đó không sửa được, chỉ huỷ được.`;
		case "CREDIT_NOTE":
			return `Giảm ${total} cho ${invoice.customer.name}: tự cấn trừ vào hoá đơn gốc ${invoice.original_invoice?.invoice_number ?? ""} trong phạm vi còn nợ, phần dư là khách trả trước.`;
	}
}

function cancelDescription(invoice: CustomerInvoiceDetail) {
	return invoice.kind === "CREDIT_NOTE"
		? "Các khoản cấn trừ của chứng từ này bị gỡ, chứng từ được cấn trừ tăng lại số còn nợ; hàng trả được điều chỉnh lại được."
		: "Chứng từ không còn tính vào công nợ. Phải huỷ / gỡ phiếu thu và điều chỉnh giảm liên quan trước.";
}

export function CiActions({
	invoice,
	dirty,
	onDeleted,
}: {
	invoice: CustomerInvoiceDetail;
	dirty: boolean;
	onDeleted: () => void;
}) {
	const canPost = usePermission("CUSTOMER_INVOICE_POST");
	const canDelete = usePermission("CUSTOMER_INVOICE_DELETE");
	const canCreate = usePermission("CUSTOMER_INVOICE_CREATE");
	const { post, cancel, remove } = useCustomerInvoiceMutations(invoice.id);
	const [dialog, setDialog] = useState<Dialog>(null);
	const [reviewed, setReviewed] = useState(invoice);
	const openChange = (name: Dialog) => (open: boolean) =>
		setDialog(open ? name : null);
	const title = docTitle(invoice.kind);
	const blocked = dirty
		? "Lưu thông tin chứng từ trước khi ghi sổ"
		: postBlockedReason(invoice);

	return (
		<>
			{invoice.status === "DRAFT" && canDelete && (
				<DeleteAction
					variant="outline"
					label="Xoá nháp"
					title={`Xoá ${title} nháp ${invoice.invoice_number}?`}
					description="Xoá chứng từ kèm toàn bộ dòng. Thao tác này không hoàn tác được."
					successMessage="Đã xoá chứng từ"
					onDelete={() => remove.mutateAsync()}
					onDeleted={onDeleted}
				/>
			)}
			{invoice.status === "DRAFT" && canPost && (
				<Button
					disabled={!!blocked}
					title={blocked}
					onClick={() => {
						setReviewed(invoice);
						setDialog("post");
					}}
				>
					<BookCheckIcon />
					Ghi sổ
				</Button>
			)}
			{invoice.kind === "INVOICE" &&
				invoice.status === "POSTED" &&
				canCreate && (
					<Link
						to="/customer-invoices/new"
						search={{ kind: "CREDIT_NOTE", original_id: invoice.id }}
						className={buttonVariants({ variant: "outline" })}
					>
						<ReceiptTextIcon />
						Lập điều chỉnh giảm
					</Link>
				)}
			{invoice.status === "POSTED" && canPost && (
				<Button variant="outline" onClick={() => setDialog("cancel")}>
					<BanIcon />
					Huỷ chứng từ
				</Button>
			)}

			<ConfirmDialog
				open={dialog === "post"}
				onOpenChange={openChange("post")}
				title={`Ghi sổ ${title} ${invoice.invoice_number}?`}
				description={postDescription(reviewed)}
				confirmLabel="Ghi sổ"
				onConfirm={async () => {
					try {
						await runAction(
							() => post.mutateAsync(reviewed.revision),
							"Đã ghi sổ chứng từ",
						);
					} catch (error) {
						if (isStaleError(error)) setDialog(null);
						throw error;
					}
				}}
			/>
			<ConfirmDialog
				open={dialog === "cancel"}
				onOpenChange={openChange("cancel")}
				title={`Huỷ ${title} ${invoice.invoice_number}?`}
				description={cancelDescription(invoice)}
				confirmLabel="Huỷ chứng từ"
				cancelLabel="Không huỷ"
				destructive
				reason="required"
				reasonLabel="Lý do huỷ"
				reasonMaxLength={500}
				onConfirm={(reason) =>
					runAction(() => cancel.mutateAsync(reason), "Đã huỷ chứng từ")
				}
			/>
		</>
	);
}
