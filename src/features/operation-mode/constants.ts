import type { LotPending } from "#/api/lot-api";
import type { GmpReadiness, OperationMode } from "#/api/operation-mode-api";
import type { StatusMap } from "#/components/common/status-badge";

export const operationModeMap: StatusMap<OperationMode> = {
	BASIC: { label: "Cơ bản", tone: "info" },
	GMP: { label: "GMP", tone: "success" },
};

export const operationModeRules: Record<OperationMode, readonly string[]> = {
	BASIC: [
		"Kho đối chiếu nhãn phụ / COA khi nhập, khớp thì lô dùng được ngay.",
		"Chưa có COA vẫn nhập và dùng được, bắt buộc có số lô NCC; hệ thống ghi nợ COA.",
		"Lô hết hạn chỉ xuất cho sản xuất khi người có quyền xác nhận kèm lý do.",
		"Thành phẩm bán được trước khi có kết quả kiểm nghiệm, trừ mẻ đã dùng lô hết hạn chưa đánh giá lại.",
	],
	GMP: [
		"Hàng cần kiểm nhập vào vị trí tạm trữ, chờ QC duyệt mới dùng được.",
		"Lô mua phải có COA mới được duyệt.",
		"Lô hết hạn không xuất cho sản xuất, phải đánh giá lại trước.",
		"Thành phẩm chờ QC duyệt mới bán được.",
	],
};

export const readinessItems: {
	key: keyof GmpReadiness;
	label: string;
	hint: string;
	search: { pending?: LotPending; preset?: "expired" };
}[] = [
	{
		key: "missing_coa",
		label: "Lô nợ COA",
		hint: "Xin NCC gửi file rồi tải lên lô NCC.",
		search: { pending: "MISSING_COA" },
	},
	{
		key: "expired_in_stock",
		label: "Lô hết hạn còn tồn",
		hint: "Đánh giá lại hoặc loại lô.",
		search: { preset: "expired" },
	},
	{
		key: "expired_in_use",
		label: "Lô hết hạn đã đưa vào sản xuất",
		hint: "Đánh giá lại để bỏ dấu trên mẻ đã dùng.",
		search: { pending: "EXPIRED_IN_USE" },
	},
	{
		key: "untested",
		label: "Lô chờ kiểm nghiệm",
		hint: "Nhập kết quả kiểm nghiệm kèm phiếu.",
		search: { pending: "UNTESTED" },
	},
	{
		key: "sale_blocked",
		label: "Lô chưa được bán",
		hint: "Mẻ dùng lô hết hạn: cần kết quả kiểm nghiệm đạt.",
		search: { pending: "SALE_BLOCKED" },
	},
	{
		key: "warehouse_accepted",
		label: "Lô do kho tiếp nhận",
		hint: "Chưa qua QC, chỉ mới kho đối chiếu khi nhập.",
		search: { pending: "WAREHOUSE_ACCEPTED" },
	},
];
