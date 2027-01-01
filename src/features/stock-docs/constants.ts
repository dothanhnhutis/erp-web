import type { OperationMode } from "#/api/operation-mode-api";
import type {
	AdjustmentReason,
	BinType,
	CountStatus,
	IssueType,
	LotStatus,
	StockDocKind,
	StockDocStatus,
} from "#/api/stock-types";
import type { SelectOption } from "#/components/common/form-fields";
import type { StatusMap } from "#/components/common/status-badge";

export const STOCK_DOC_STATUSES = [
	"DRAFT",
	"POSTED",
	"CANCELLED",
] as const satisfies readonly StockDocStatus[];

export const LOT_STATUSES = [
	"QUARANTINE",
	"RELEASED",
	"REJECTED",
	"RETEST",
] as const satisfies readonly LotStatus[];

export const stockDocStatusMap: StatusMap<StockDocStatus> = {
	DRAFT: { label: "Nháp", tone: "neutral" },
	POSTED: { label: "Đã ghi sổ", tone: "success" },
	CANCELLED: { label: "Đã huỷ", tone: "danger" },
};

export const stockDocStatusOptions = (
	Object.keys(stockDocStatusMap) as StockDocStatus[]
).map((value) => ({ value, label: stockDocStatusMap[value].label }));

export const lotStatusMap: StatusMap<LotStatus> = {
	QUARANTINE: { label: "Chờ QC", tone: "warning" },
	RELEASED: { label: "Đã duyệt", tone: "success" },
	REJECTED: { label: "Không đạt", tone: "danger" },
	RETEST: { label: "Chờ kiểm nghiệm lại", tone: "info" },
};

export const lotStatusOptions: SelectOption<LotStatus>[] = (
	Object.keys(lotStatusMap) as LotStatus[]
).map((value) => ({ value, label: lotStatusMap[value].label }));

export const binTypesForLotStatus: Record<LotStatus, readonly BinType[]> = {
	QUARANTINE: ["TEMPORARY"],
	RELEASED: ["PRESERVATION", "TEMPORARY"],
	REJECTED: ["RETURNS", "DISPOSAL"],
	RETEST: ["PRESERVATION", "TEMPORARY"],
};

export const transferBinTypesForLotStatus: Record<
	LotStatus,
	readonly BinType[]
> = {
	QUARANTINE: ["TEMPORARY"],
	RELEASED: ["PRESERVATION"],
	REJECTED: ["RETURNS", "DISPOSAL"],
	RETEST: ["PRESERVATION", "TEMPORARY"],
};

export const stockDocKindLabels: Record<StockDocKind, string> = {
	OPENING: "Tồn đầu kỳ",
	GOODS_RECEIPT: "Nhập kho",
	TRANSFER: "Chuyển kho",
	ISSUE: "Xuất kho",
	COUNT: "Kiểm kê",
	ADJUSTMENT: "Điều chỉnh tồn",
	PRODUCTION_RECEIPT: "Nhập thành phẩm",
	PRODUCTION_RETURN: "Trả vật tư",
	VENDOR_INVOICE: "Hoá đơn NCC",
	CUSTOMER_RETURN: "Khách trả hàng",
};

export const issueTypeLabels: Record<IssueType, string> = {
	PRODUCTION: "Xuất sản xuất",
	QC_SAMPLE: "Lấy mẫu QC",
	SALE: "Xuất bán",
	RETURN_VENDOR: "Trả NCC",
	SCRAP: "Huỷ hàng",
};

export const issueTypeOptions: SelectOption<IssueType>[] = [
	{
		value: "PRODUCTION",
		label: issueTypeLabels.PRODUCTION,
		description: "Nguyên vật liệu cho lệnh sản xuất đã phát",
	},
	{
		value: "SALE",
		label: issueTypeLabels.SALE,
		description: "Chỉ lô đã duyệt, còn hạn, ở vị trí lưu trữ",
	},
	{
		value: "QC_SAMPLE",
		label: issueTypeLabels.QC_SAMPLE,
		description: "Lấy mẫu kiểm nghiệm, được lấy cả lô chờ QC",
	},
	{
		value: "RETURN_VENDOR",
		label: issueTypeLabels.RETURN_VENDOR,
		description: "Trả hàng cho nhà cung cấp",
	},
	{
		value: "SCRAP",
		label: issueTypeLabels.SCRAP,
		description: "Huỷ hàng hỏng / hết hạn / không đạt",
	},
];

export const issueLotStatuses: Record<IssueType, readonly LotStatus[]> = {
	PRODUCTION: ["RELEASED"],
	SALE: ["RELEASED"],
	QC_SAMPLE: ["QUARANTINE", "RELEASED", "RETEST"],
	RETURN_VENDOR: ["QUARANTINE", "RELEASED", "RETEST", "REJECTED"],
	SCRAP: ["QUARANTINE", "RELEASED", "RETEST", "REJECTED"],
};

export const issueStrict = (type: IssueType) =>
	type === "PRODUCTION" || type === "SALE";

export function issueLotRules(
	type: IssueType,
	mode: OperationMode | undefined,
): {
	allowedStatuses: readonly LotStatus[];
	rejectExpired: boolean;
	rejectSaleBlocked: boolean;
} {
	const relaxed = type === "PRODUCTION" && mode === "BASIC";
	return {
		allowedStatuses: relaxed ? ["RELEASED", "RETEST"] : issueLotStatuses[type],
		rejectExpired: issueStrict(type) && !relaxed,
		rejectSaleBlocked: type === "SALE",
	};
}

export type AdjustmentDirection = "increase" | "decrease";

export const adjustmentDirectionLabels: Record<AdjustmentDirection, string> = {
	increase: "Tăng tồn",
	decrease: "Giảm tồn",
};

export const adjustmentReasonLabels: Record<AdjustmentReason, string> = {
	DAMAGE: "Hỏng, vỡ",
	LOSS: "Mất, hao hụt",
	EXPIRED: "Hết hạn",
	FOUND: "Tìm thấy hàng thừa",
	OTHER: "Khác",
};

export const adjustmentDirections: Record<
	AdjustmentReason,
	readonly AdjustmentDirection[]
> = {
	DAMAGE: ["decrease"],
	LOSS: ["decrease"],
	EXPIRED: ["decrease"],
	FOUND: ["increase"],
	OTHER: ["increase", "decrease"],
};

export const adjustmentReasonOptions: SelectOption<AdjustmentReason>[] = (
	Object.keys(adjustmentReasonLabels) as AdjustmentReason[]
).map((value) => ({
	value,
	label: adjustmentReasonLabels[value],
	description:
		adjustmentDirections[value].length === 2
			? "Tăng hoặc giảm tồn"
			: adjustmentDirections[value][0] === "increase"
				? "Chỉ tăng tồn"
				: "Chỉ giảm tồn",
}));

export function adjustmentSignOk(reason: AdjustmentReason, delta: number) {
	if (delta === 0) return false;
	return adjustmentDirections[reason].includes(
		delta > 0 ? "increase" : "decrease",
	);
}

export const countStatusMap: StatusMap<CountStatus> = {
	DRAFT: { label: "Nháp", tone: "neutral" },
	COUNTING: { label: "Đang đếm", tone: "info" },
	POSTED: { label: "Đã ghi sổ", tone: "success" },
	CANCELLED: { label: "Đã huỷ", tone: "danger" },
};

export const countStatusOptions = (
	Object.keys(countStatusMap) as CountStatus[]
).map((value) => ({ value, label: countStatusMap[value].label }));

export const MAX_PREFILL_LOTS = 50;

export const QTY_LIMIT = { scale: 3, intDigits: 12 };
export const QTY_MESSAGE =
	"Số lượng phải lớn hơn 0, tối đa 12 chữ số phần nguyên và 3 chữ số thập phân";
export const BASE_QTY_LIMIT = { scale: 6, intDigits: 12 };
export const BASE_QTY_MESSAGE =
	"Số lượng phải lớn hơn 0, tối đa 12 chữ số phần nguyên và 6 chữ số thập phân";
export const UNIT_COST_VND_LIMIT = { scale: 6, intDigits: 12, allowZero: true };
export const UNIT_COST_VND_MESSAGE =
	"Giá vốn phải từ 0 trở lên, tối đa 12 chữ số phần nguyên và 6 chữ số thập phân";
export const MAX_PACKAGES = 1000;

const LOT_CODE_RE = /^[A-Z0-9][A-Z0-9._/-]*$/;
const SYSTEM_LOT_CODE_RE = /^LOT\d{4}-\d+$/i;
export const LOT_CODE_MAX = 50;

export function lotCodeError(raw: string): string | undefined {
	const code = raw.trim().toUpperCase();
	if (!code) return undefined;
	if (SYSTEM_LOT_CODE_RE.test(code))
		return "Mã lô dạng LOTyymm-nnnn do hệ thống cấp; để trống để hệ thống tự cấp mã";
	if (code.length > LOT_CODE_MAX || !LOT_CODE_RE.test(code))
		return "Mã lô chỉ gồm chữ cái không dấu, số và các ký tự . _ / - (bắt đầu bằng chữ hoặc số, tối đa 50 ký tự)";
	return undefined;
}

export function marketLotCodeError(raw: string): string | undefined {
	const code = raw.trim().toUpperCase();
	if (!code) return undefined;
	if (code.length > LOT_CODE_MAX || !LOT_CODE_RE.test(code))
		return "Số lô thị trường chỉ gồm chữ cái không dấu, số và các ký tự . _ / - (bắt đầu bằng chữ hoặc số, tối đa 50 ký tự)";
	return undefined;
}

export const docTimeNotFuture = (v: string) =>
	!v || new Date(v).getTime() <= Date.now() + 5 * 60_000;
