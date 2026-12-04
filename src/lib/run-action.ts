import { toast } from "#/components/ui/toast";
import { getErrorMessage } from "#/lib/form-errors";

/**
 * Chạy một thao tác (gọi API / mutation) rồi báo kết quả bằng toast. Ném lại lỗi để dialog xác
 * nhận gọi nó không tự đóng. Phiếu kho dùng `useRunStockAction` (thêm hướng dẫn khi kỳ đã khoá sổ).
 */
export async function runAction(
	action: () => Promise<unknown>,
	success?: string,
) {
	try {
		await action();
		if (success) toast.add({ type: "success", title: success });
	} catch (error) {
		toast.add({ type: "error", title: getErrorMessage(error) });
		throw error;
	}
}
