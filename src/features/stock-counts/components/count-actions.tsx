import { BanIcon, BookCheckIcon, PlayIcon } from "lucide-react";
import { useState } from "react";
import type { StockCountDetail } from "#/api/stock-count-api";
import { ConfirmDialog } from "#/components/common/confirm-dialog";
import { DeleteAction } from "#/components/common/delete-action";
import { Button } from "#/components/ui/button";
import { usePermission } from "#/features/auth/permissions";
import { useRunStockAction } from "#/features/stock-docs/use-run-stock-action";
import { useCountMutations } from "../hooks";
import { countScope } from "../scope";

type Dialog = "start" | "post" | "cancel" | null;

/**
 * Hành động theo trạng thái phiếu kiểm kê:
 * - Nháp: Xoá / Bắt đầu đếm (khoá vị trí, chụp tồn sổ).
 * - Đang đếm: Huỷ (mở khoá vị trí) / Ghi sổ (cần đếm đủ mọi dòng).
 * - Đã ghi sổ: Huỷ (đảo chênh lệch).
 */
export function CountActions({
	count,
	onDeleted,
}: {
	count: StockCountDetail;
	onDeleted: () => void;
}) {
	const canUpdate = usePermission("STOCK_COUNT_UPDATE");
	const canPost = usePermission("STOCK_COUNT_POST");
	const canDelete = usePermission("STOCK_COUNT_DELETE");
	const { start, post, cancel, remove } = useCountMutations(count.id);
	const [dialog, setDialog] = useState<Dialog>(null);
	const run = useRunStockAction();
	const openChange = (name: Dialog) => (open: boolean) =>
		setDialog(open ? name : null);

	const uncounted = count.line_count - count.counted_line_count;
	const scope = countScope(count);

	return (
		<>
			{count.status === "DRAFT" && canDelete && (
				<DeleteAction
					variant="outline"
					label="Xoá phiếu"
					title={`Xoá phiếu kiểm kê nháp ${count.count_number}?`}
					description="Thao tác này không hoàn tác được."
					successMessage="Đã xoá phiếu"
					onDelete={() => remove.mutateAsync()}
					onDeleted={onDeleted}
				/>
			)}
			{count.status === "DRAFT" && canUpdate && (
				<Button onClick={() => setDialog("start")}>
					<PlayIcon />
					Bắt đầu đếm
				</Button>
			)}
			{(count.status === "COUNTING" || count.status === "POSTED") &&
				canPost && (
					<Button variant="outline" onClick={() => setDialog("cancel")}>
						<BanIcon />
						Huỷ phiếu
					</Button>
				)}
			{count.status === "COUNTING" && canPost && (
				<Button
					disabled={uncounted > 0}
					title={
						uncounted > 0 ? `Còn ${uncounted} dòng chưa nhập số đếm` : undefined
					}
					onClick={() => setDialog("post")}
				>
					<BookCheckIcon />
					Ghi sổ
				</Button>
			)}

			<ConfirmDialog
				open={dialog === "start"}
				onOpenChange={openChange("start")}
				title={`Bắt đầu đếm ${count.count_number}?`}
				description={`Hệ thống chụp tồn sổ của mọi lô trong phạm vi ${scope} thành các dòng đếm và khoá các vị trí này: không nhập / xuất / chuyển được cho tới khi ghi sổ hoặc huỷ phiếu.`}
				confirmLabel="Bắt đầu đếm"
				onConfirm={() => run(() => start.mutateAsync(), "Đã bắt đầu đếm")}
			/>
			<ConfirmDialog
				open={dialog === "post"}
				onOpenChange={openChange("post")}
				title={`Ghi sổ phiếu kiểm kê ${count.count_number}?`}
				description="Chênh lệch giữa số đếm và tồn sổ được ghi vào tồn kho; các vị trí được mở khoá."
				confirmLabel="Ghi sổ"
				onConfirm={() => run(() => post.mutateAsync(), "Đã ghi sổ phiếu")}
			/>
			<ConfirmDialog
				open={dialog === "cancel"}
				onOpenChange={openChange("cancel")}
				title={`Huỷ phiếu kiểm kê ${count.count_number}?`}
				description={
					count.status === "COUNTING"
						? "Bỏ kết quả đếm và mở khoá các vị trí trong phạm vi."
						: "Đảo lại chênh lệch đã ghi sổ. Không huỷ được nếu phần hàng tăng thêm đã bị xuất / chuyển bớt."
				}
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
