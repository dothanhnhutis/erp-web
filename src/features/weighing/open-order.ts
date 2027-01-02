import type { ScannedOrder } from "#/api/lot-api";
import { orderStatusMap } from "#/features/production-orders/constants";
import type { ScanFeedback } from "#/features/scan/scanner-dialog";

export function orderProblem(
	order: Pick<ScannedOrder, "order_number" | "production_type" | "status">,
): ScanFeedback | undefined {
	if (order.production_type !== "COMPOUNDING")
		return {
			tone: "error",
			title: "Lệnh này không có bước cân",
			text: `${order.order_number} là lệnh đóng gói, lấy bao bì bằng phiếu xuất kho`,
		};
	if (order.status !== "RELEASED" && order.status !== "IN_PROGRESS")
		return {
			tone: "error",
			title: "Lệnh này không cân được",
			text: `${order.order_number} đang ở trạng thái "${orderStatusMap[order.status].label}"`,
		};
	return undefined;
}
