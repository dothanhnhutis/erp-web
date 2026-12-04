import { BanIcon, BookCheckIcon } from "lucide-react";
import { useState } from "react";
import type { StockDocStatus } from "#/api/stock-types";
import { ConfirmDialog } from "#/components/common/confirm-dialog";
import { DeleteAction } from "#/components/common/delete-action";
import { Button } from "#/components/ui/button";
import { type Permission, usePermission } from "#/features/auth/permissions";
import { useRunStockAction } from "../use-run-stock-action";

/**
 * Thanh hành động chung của phiếu kho: Xoá (nháp) / Ghi sổ (nháp) / Huỷ (đã ghi sổ, bắt lý do).
 * Nút ẩn khi thiếu quyền; `postBlockedReason` khoá nút ghi sổ (vd phiếu chưa có dòng).
 */
export function StockDocActions({
	docLabel,
	number,
	status,
	postPermission,
	deletePermission,
	postBlockedReason,
	postDescription,
	cancelDescription,
	onPost,
	onCancel,
	onDelete,
	onDeleted,
}: {
	/** vd "phiếu nhập kho" */
	docLabel: string;
	number: string;
	status: StockDocStatus;
	postPermission: Permission;
	deletePermission: Permission;
	postBlockedReason?: string;
	postDescription?: React.ReactNode;
	cancelDescription?: React.ReactNode;
	onPost: () => Promise<unknown>;
	onCancel: (reason: string) => Promise<unknown>;
	onDelete: () => Promise<unknown>;
	onDeleted: () => void;
}) {
	const canPost = usePermission(postPermission);
	const canDelete = usePermission(deletePermission);
	const [dialog, setDialog] = useState<"post" | "cancel" | null>(null);
	const run = useRunStockAction();

	return (
		<>
			{status === "DRAFT" && canDelete && (
				<DeleteAction
					variant="outline"
					label="Xoá phiếu"
					title={`Xoá ${docLabel} nháp ${number}?`}
					description="Xoá phiếu kèm toàn bộ dòng. Thao tác này không hoàn tác được."
					successMessage="Đã xoá phiếu"
					onDelete={onDelete}
					onDeleted={onDeleted}
				/>
			)}
			{status === "POSTED" && canPost && (
				<Button variant="outline" onClick={() => setDialog("cancel")}>
					<BanIcon />
					Huỷ phiếu
				</Button>
			)}
			{status === "DRAFT" && canPost && (
				<Button
					disabled={!!postBlockedReason}
					title={postBlockedReason}
					onClick={() => setDialog("post")}
				>
					<BookCheckIcon />
					Ghi sổ
				</Button>
			)}

			<ConfirmDialog
				open={dialog === "post"}
				onOpenChange={(open) => setDialog(open ? "post" : null)}
				title={`Ghi sổ ${docLabel} ${number}?`}
				description={
					postDescription ??
					"Sau khi ghi sổ, tồn kho được cập nhật và phiếu không sửa dòng được nữa."
				}
				confirmLabel="Ghi sổ"
				onConfirm={() => run(onPost, "Đã ghi sổ phiếu")}
			/>
			<ConfirmDialog
				open={dialog === "cancel"}
				onOpenChange={(open) => setDialog(open ? "cancel" : null)}
				title={`Huỷ ${docLabel} ${number}?`}
				description={
					cancelDescription ??
					"Huỷ phiếu sẽ đảo toàn bộ biến động kho của phiếu. Không huỷ được nếu hàng đã xuất / chuyển bớt."
				}
				confirmLabel="Huỷ phiếu"
				cancelLabel="Không huỷ"
				destructive
				reason="required"
				reasonLabel="Lý do huỷ"
				reasonMaxLength={500}
				onConfirm={(reason) => run(() => onCancel(reason), "Đã huỷ phiếu")}
			/>
		</>
	);
}
