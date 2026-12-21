import type { PlanAction, PlanStatus } from "#/api/production-plan-api";
import type { StatusMap } from "#/components/common/status-badge";

export const planStatusMap: StatusMap<PlanStatus> = {
	DRAFT: { label: "Nháp", tone: "neutral" },
	CONFIRMED: { label: "Đã chốt", tone: "success" },
	CANCELLED: { label: "Đã huỷ", tone: "danger" },
};

export const planActionMap: StatusMap<PlanAction> = {
	BUY: { label: "Mua", tone: "info" },
	MAKE: { label: "Sản xuất thêm", tone: "warning" },
	NO_BOM: { label: "Chưa có công thức", tone: "danger" },
};

export const PLAN_QTY_LIMIT = { scale: 3, intDigits: 12 };
export const PLAN_QTY_MESSAGE =
	"Số lượng phải lớn hơn 0, tối đa 12 chữ số phần nguyên và 3 chữ số thập phân";
export const MAX_PLAN_LINES = 100;
