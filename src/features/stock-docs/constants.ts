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

/**
 * Loại vị trí được phép theo trạng thái QC của lô (luật của BE):
 * chờ QC → tạm trữ; đã duyệt → lưu trữ hoặc tạm trữ; không đạt → trả hàng / huỷ;
 * chờ kiểm nghiệm lại → nằm nguyên vị trí lưu trữ hoặc tạm trữ.
 */
export const binTypesForLotStatus: Record<LotStatus, readonly BinType[]> = {
	QUARANTINE: ["TEMPORARY"],
	RELEASED: ["PRESERVATION", "TEMPORARY"],
	REJECTED: ["RETURNS", "DISPOSAL"],
	RETEST: ["PRESERVATION", "TEMPORARY"],
};

/**
 * Vị trí ĐẾN của phiếu chuyển kho theo trạng thái QC của lô (chặt hơn tồn đầu kỳ / nhập kho):
 * chờ QC → tạm trữ; đã duyệt → lưu trữ; không đạt → trả hàng / huỷ; chờ kiểm nghiệm lại →
 * lưu trữ hoặc tạm trữ.
 */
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

/** Trạng thái QC của lô được xuất theo loại phiếu (luật của BE) */
export const issueLotStatuses: Record<IssueType, readonly LotStatus[]> = {
	PRODUCTION: ["RELEASED"],
	SALE: ["RELEASED"],
	QC_SAMPLE: ["QUARANTINE", "RELEASED"],
	RETURN_VENDOR: ["QUARANTINE", "RELEASED", "REJECTED"],
	SCRAP: ["QUARANTINE", "RELEASED", "REJECTED"],
};

/** Sản xuất / bán: chỉ lấy hàng ở vị trí lưu trữ và không xuất lô đã hết hạn */
export const issueStrict = (type: IssueType) =>
	type === "PRODUCTION" || type === "SALE";

export type AdjustmentDirection = "increase" | "decrease";

export const adjustmentReasonLabels: Record<AdjustmentReason, string> = {
	DAMAGE: "Hỏng, vỡ",
	LOSS: "Mất, hao hụt",
	EXPIRED: "Hết hạn",
	FOUND: "Tìm thấy hàng thừa",
	OTHER: "Khác",
};

/** Chiều điều chỉnh được phép theo lý do */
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

/** Dấu của lượng chênh có hợp lý do không */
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

/** Tối đa dòng điền sẵn khi tạo phiếu chuyển từ danh sách lô */
export const MAX_PREFILL_LOTS = 50;

// Giới hạn số của phiếu kho (khớp NUMERIC của BE)
export const QTY_LIMIT = { scale: 3, intDigits: 12 };
export const QTY_MESSAGE =
	"Số lượng phải lớn hơn 0, tối đa 12 chữ số phần nguyên và 3 chữ số thập phân";
/** Lượng theo đơn vị cơ sở nhập tay (số đếm, lượng điều chỉnh): BE cho 6 chữ số thập phân */
export const BASE_QTY_LIMIT = { scale: 6, intDigits: 12 };
export const BASE_QTY_MESSAGE =
	"Số lượng phải lớn hơn 0, tối đa 12 chữ số phần nguyên và 6 chữ số thập phân";
/** Giá vốn VND / 1 đơn vị cơ sở (tồn đầu kỳ) */
export const UNIT_COST_VND_LIMIT = { scale: 6, intDigits: 12, allowZero: true };
export const UNIT_COST_VND_MESSAGE =
	"Giá vốn phải từ 0 trở lên, tối đa 12 chữ số phần nguyên và 6 chữ số thập phân";
export const MAX_PACKAGES = 1000;

// Mã lô nhập tay (tồn đầu kỳ): chữ không dấu, số, `. _ / -`; dạng LOTyymm-nnnn để hệ thống cấp
const LOT_CODE_RE = /^[A-Z0-9][A-Z0-9._/-]*$/;
const SYSTEM_LOT_CODE_RE = /^LOT\d{4}-\d+$/i;
export const LOT_CODE_MAX = 50;

/** Lỗi của mã lô nhập tay (rỗng = hợp lệ / để hệ thống cấp) */
export function lotCodeError(raw: string): string | undefined {
	const code = raw.trim().toUpperCase();
	if (!code) return undefined;
	if (SYSTEM_LOT_CODE_RE.test(code))
		return "Mã lô dạng LOTyymm-nnnn do hệ thống cấp; để trống để hệ thống tự cấp mã";
	if (code.length > LOT_CODE_MAX || !LOT_CODE_RE.test(code))
		return "Mã lô chỉ gồm chữ cái không dấu, số và các ký tự . _ / - (bắt đầu bằng chữ hoặc số, tối đa 50 ký tự)";
	return undefined;
}

/** Lỗi của số lô thị trường (rỗng = hợp lệ / không có); cùng luật ký tự với mã lô */
export function marketLotCodeError(raw: string): string | undefined {
	const code = raw.trim().toUpperCase();
	if (!code) return undefined;
	if (code.length > LOT_CODE_MAX || !LOT_CODE_RE.test(code))
		return "Số lô thị trường chỉ gồm chữ cái không dấu, số và các ký tự . _ / - (bắt đầu bằng chữ hoặc số, tối đa 50 ký tự)";
	return undefined;
}

/** Thời điểm chứng từ (`datetime-local`): không được sau hiện tại (cho lệch đồng hồ 5 phút) */
export const docTimeNotFuture = (v: string) =>
	!v || new Date(v).getTime() <= Date.now() + 5 * 60_000;
