import type { GrSourceType } from "#/api/goods-receipt-api";
import type { SelectOption } from "#/components/common/form-fields";

export const grSourceLabels: Record<GrSourceType, string> = {
	PURCHASE_ORDER: "Theo phiếu mua hàng",
	DIRECT: "Mua trực tiếp",
};

export const grSourceOptions: SelectOption<GrSourceType>[] = [
	{
		value: "PURCHASE_ORDER",
		label: grSourceLabels.PURCHASE_ORDER,
		description: "Nhận hàng của PO đã xác nhận; dòng lấy từ PO.",
	},
	{
		value: "DIRECT",
		label: grSourceLabels.DIRECT,
		description: "Mua lẻ không qua PO; cần số và ngày hoá đơn khi ghi sổ.",
	},
];

export const INVOICE_FILE_TYPES = [
	"application/pdf",
	"image/jpeg",
	"image/png",
	"image/webp",
];
export const INVOICE_FILE_MAX_BYTES = 20 * 1024 * 1024;
