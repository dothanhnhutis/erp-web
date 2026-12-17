import { useNavigate } from "@tanstack/react-router";
import { BanIcon, BookCheckIcon } from "lucide-react";
import { useState } from "react";
import { isStaleError } from "#/api/api";
import type { CustomerReturnDetail } from "#/api/customer-return-api";
import { ConfirmDialog } from "#/components/common/confirm-dialog";
import { DeleteAction } from "#/components/common/delete-action";
import { Button } from "#/components/ui/button";
import { usePermission } from "#/features/auth/permissions";
import { useRunStockAction } from "#/features/stock-docs/use-run-stock-action";
import { useReturnMutations } from "../hooks";

export function ReturnActions({
	ret,
	dirty,
}: {
	ret: CustomerReturnDetail;
	dirty: boolean;
}) {
	const navigate = useNavigate();
	const canPost = usePermission("CUSTOMER_RETURN_POST");
	const canDelete = usePermission("CUSTOMER_RETURN_DELETE");
	const { post, cancel, remove } = useReturnMutations(ret.id);
	const run = useRunStockAction();
	const [dialog, setDialog] = useState<"post" | "cancel" | null>(null);
	const [reviewed, setReviewed] = useState(ret.revision);

	const isDraft = ret.status === "DRAFT";
	const postProblem =
		ret.lines.length === 0
			? "Phiếu chưa có dòng nào"
			: dirty
				? "Lưu thông tin phiếu trước khi ghi sổ"
				: undefined;
	const decided = ret.lines.some(
		(l) => l.decision !== null && l.decision !== "PENDING",
	);

	return (
		<>
			{isDraft && canDelete && (
				<DeleteAction
					variant="outline"
					label="Xoá phiếu"
					title={`Xoá phiếu khách trả nháp ${ret.return_number}?`}
					description="Xoá phiếu kèm toàn bộ dòng. Thao tác này không hoàn tác được."
					successMessage="Đã xoá phiếu"
					onDelete={() => remove.mutateAsync()}
					onDeleted={() => navigate({ to: "/customer-returns", replace: true })}
				/>
			)}
			{ret.status === "POSTED" && canPost && (
				<Button
					variant="outline"
					disabled={decided}
					title={
						decided ? "QC đã quyết định nên không huỷ phiếu được" : undefined
					}
					onClick={() => setDialog("cancel")}
				>
					<BanIcon />
					Huỷ phiếu
				</Button>
			)}
			{isDraft && canPost && (
				<Button
					disabled={!!postProblem}
					title={postProblem}
					onClick={() => {
						setReviewed(ret.revision);
						setDialog("post");
					}}
				>
					<BookCheckIcon />
					Ghi sổ
				</Button>
			)}

			<ConfirmDialog
				open={dialog === "post"}
				onOpenChange={(open) => setDialog(open ? "post" : null)}
				title={`Ghi sổ phiếu khách trả ${ret.return_number}?`}
				description={`Nhập ${ret.lines.length} dòng vào vị trí hàng trả. Hàng bị giữ, chưa bán lại được cho tới khi QC nhận lại.`}
				confirmLabel="Ghi sổ"
				onConfirm={async () => {
					try {
						await run(() => post.mutateAsync(reviewed), "Đã ghi sổ phiếu");
					} catch (error) {
						if (isStaleError(error)) setDialog(null);
						throw error;
					}
				}}
			/>
			<ConfirmDialog
				open={dialog === "cancel"}
				onOpenChange={(open) => setDialog(open ? "cancel" : null)}
				title={`Huỷ phiếu khách trả ${ret.return_number}?`}
				description="Hàng trả bị trừ lại khỏi vị trí hàng trả, đơn bán tính lại số khách đã trả."
				confirmLabel="Huỷ phiếu"
				cancelLabel="Không huỷ"
				destructive
				reason="required"
				reasonLabel="Lý do huỷ"
				reasonMaxLength={500}
				onConfirm={(reason) =>
					run(() => cancel.mutateAsync(reason), "Đã huỷ phiếu")
				}
			/>
		</>
	);
}
