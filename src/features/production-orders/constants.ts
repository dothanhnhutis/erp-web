import type {
	ProductionOrderStatus,
	ReservationStatus,
} from "#/api/production-order-api";
import type { SelectOption } from "#/components/common/form-fields";
import type { StatusMap } from "#/components/common/status-badge";

export const orderStatusMap: StatusMap<ProductionOrderStatus> = {
	DRAFT: { label: "Nháp", tone: "neutral" },
	RELEASED: { label: "Đã phát", tone: "info" },
	IN_PROGRESS: { label: "Đang sản xuất", tone: "warning" },
	COMPLETED: { label: "Hoàn thành", tone: "success" },
	CANCELLED: { label: "Đã huỷ", tone: "danger" },
};

export const orderStatusOptions: SelectOption<ProductionOrderStatus>[] = (
	Object.keys(orderStatusMap) as ProductionOrderStatus[]
).map((value) => ({ value, label: orderStatusMap[value].label }));

export const reservationStatusMap: StatusMap<ReservationStatus> = {
	ACTIVE: { label: "Đang giữ", tone: "info" },
	CONSUMED: { label: "Đã xuất", tone: "success" },
	RELEASED: { label: "Đã nhả", tone: "neutral" },
};

// Giới hạn số (khớp BE)
export const ORDER_QTY_LIMIT = { scale: 3, intDigits: 12 };
export const ORDER_QTY_MESSAGE =
	"Lượng phải lớn hơn 0, tối đa 12 chữ số phần nguyên và 3 chữ số thập phân";
/** Lượng giữ (đơn vị chính) */
export const RESERVE_QTY_LIMIT = { scale: 6, intDigits: 12 };
/** Lượng dùng / hỏng khi hoàn thành (đơn vị chính, cho phép 0) */
export const USAGE_QTY_LIMIT = { scale: 6, intDigits: 12, allowZero: true };
/** Số lô ra nhập tay (cùng luật mã lô) */
export const BATCH_NO_MAX = 50;
