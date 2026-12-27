import type {
	GrSourceType,
	ReceiptCheck,
	ReceiptCheckMethod,
} from "#/api/goods-receipt-api";
import type { OperationMode } from "#/api/operation-mode-api";
import type { BinType } from "#/api/stock-types";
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

export const receiptCheckLabels: Record<ReceiptCheckMethod, string> = {
	LABEL: "Nhãn phụ",
	COA_PAPER: "COA giấy",
	COA_EMAIL: "COA qua mail",
};

export const receiptCheckOptions: SelectOption<ReceiptCheckMethod>[] = [
	{
		value: "LABEL",
		label: receiptCheckLabels.LABEL,
		description: "Chưa có COA, chỉ xem nhãn phụ trên bao bì",
	},
	{
		value: "COA_PAPER",
		label: receiptCheckLabels.COA_PAPER,
		description: "So nhãn phụ với COA giao kèm hàng",
	},
	{
		value: "COA_EMAIL",
		label: receiptCheckLabels.COA_EMAIL,
		description: "So nhãn phụ với COA NCC gửi qua mail",
	},
];

export function receivingBinTypes(
	mode: OperationMode | undefined,
	requiresQc: boolean | undefined,
	matched: boolean,
): readonly BinType[] | undefined {
	if (!matched) return ["TEMPORARY"];
	if (mode === undefined || requiresQc === undefined) return undefined;
	return requiresQc && mode === "GMP"
		? ["TEMPORARY"]
		: ["PRESERVATION", "TEMPORARY"];
}

export const defaultReceivingBinType = (
	mode: OperationMode | undefined,
): BinType => (mode === "BASIC" ? "PRESERVATION" : "TEMPORARY");

export const sameCheck = (a: ReceiptCheck, b: ReceiptCheck) =>
	a.method === b.method &&
	a.matched === b.matched &&
	(a.notes ?? "") === (b.notes ?? "");

export const INVOICE_FILE_TYPES = [
	"application/pdf",
	"image/jpeg",
	"image/png",
	"image/webp",
];
export const INVOICE_FILE_MAX_BYTES = 20 * 1024 * 1024;
