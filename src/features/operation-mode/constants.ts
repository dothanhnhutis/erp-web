import type { LinkProps } from "@tanstack/react-router";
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
		"Hàng đã có tiêu chuẩn chất lượng: lô phải có phiếu kiểm nghiệm đạt, được người khác duyệt, mới được dùng.",
		"Thành phẩm, bán thành phẩm: hồ sơ lô sản xuất phải ghi đủ, có người kiểm từng bước và được duyệt rồi mới duyệt lô.",
		"Bước sản xuất không đạt phải có phiếu sai lệch; lô còn phiếu sai lệch chưa đóng thì chưa duyệt được.",
	],
};

const lotsWith = (search: { pending?: LotPending; preset?: "expired" }) => ({
	to: "/lots" as const,
	search,
});

export const readinessItems: {
	key: keyof GmpReadiness;
	label: string;
	hint: string;
	link: Pick<LinkProps, "to" | "search">;
}[] = [
	{
		key: "missing_coa",
		label: "Lô nợ COA",
		hint: "Xin NCC gửi file rồi tải lên lô NCC.",
		link: lotsWith({ pending: "MISSING_COA" }),
	},
	{
		key: "expired_in_stock",
		label: "Lô hết hạn còn tồn",
		hint: "Đánh giá lại hoặc loại lô.",
		link: lotsWith({ preset: "expired" }),
	},
	{
		key: "expired_in_use",
		label: "Lô hết hạn đã đưa vào sản xuất",
		hint: "Đánh giá lại để bỏ dấu trên mẻ đã dùng.",
		link: lotsWith({ pending: "EXPIRED_IN_USE" }),
	},
	{
		key: "untested",
		label: "Lô chờ kiểm nghiệm",
		hint: "Nhập kết quả kiểm nghiệm kèm phiếu.",
		link: lotsWith({ pending: "UNTESTED" }),
	},
	{
		key: "sale_blocked",
		label: "Lô chưa được bán",
		hint: "Mẻ dùng lô hết hạn: cần kết quả kiểm nghiệm đạt.",
		link: lotsWith({ pending: "SALE_BLOCKED" }),
	},
	{
		key: "warehouse_accepted",
		label: "Lô do kho tiếp nhận",
		hint: "Chưa qua QC, chỉ mới kho đối chiếu khi nhập.",
		link: lotsWith({ pending: "WAREHOUSE_ACCEPTED" }),
	},
	{
		key: "items_without_spec",
		label: "Hàng chưa có tiêu chuẩn chất lượng",
		hint: "Lập tiêu chuẩn và gửi duyệt cho từng mặt hàng quản lý theo lô.",
		link: { to: "/item-specs" },
	},
];
