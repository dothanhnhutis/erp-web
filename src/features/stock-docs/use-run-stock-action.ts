import { useNavigate } from "@tanstack/react-router";
import { toast } from "#/components/ui/toast";
import { getErrorMessage } from "#/lib/form-errors";

/**
 * Chạy một thao tác ghi sổ / huỷ / bắt đầu đếm của phiếu kho rồi báo kết quả. Lỗi 409 "kỳ kho đã
 * khoá sổ" kèm hướng xử lý + nút sang trang khoá sổ kho. Ném lại lỗi để dialog xác nhận không đóng.
 */
export function useRunStockAction() {
	const navigate = useNavigate();
	return async (action: () => Promise<unknown>, success: string) => {
		try {
			await action();
			toast.add({ type: "success", title: success });
		} catch (error) {
			const message = getErrorMessage(error);
			const locked = /khoá sổ/i.test(message);
			toast.add({
				type: "error",
				title: message,
				description: locked
					? "Đổi ngày chứng từ sang kỳ đang mở, hoặc nhờ người có quyền khoá sổ mở lại kỳ."
					: undefined,
				actionProps: locked
					? {
							children: "Xem khoá sổ kho",
							onClick: () => void navigate({ to: "/inventory-periods" }),
						}
					: undefined,
			});
			throw error;
		}
	};
}
