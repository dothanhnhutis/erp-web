import type {
	InvoiceLineType,
	InvoiceStatus,
	MatchIssue,
	MatchStatus,
} from "#/api/vendor-invoice-api";
import type { SelectOption } from "#/components/common/form-fields";
import type { StatusMap } from "#/components/common/status-badge";
import { formatNumber } from "#/lib/format";

export const invoiceStatusMap: StatusMap<InvoiceStatus> = {
	DRAFT: { label: "Nháp", tone: "neutral" },
	PENDING_APPROVAL: { label: "Chờ duyệt", tone: "warning" },
	POSTED: { label: "Đã ghi sổ", tone: "success" },
	CANCELLED: { label: "Đã huỷ", tone: "danger" },
};

export const invoiceStatusOptions = (
	Object.keys(invoiceStatusMap) as InvoiceStatus[]
).map((value) => ({ value, label: invoiceStatusMap[value].label }));

export const matchStatusMap: StatusMap<MatchStatus> = {
	MATCHED: { label: "Khớp", tone: "success" },
	VARIANCE: { label: "Có lệch", tone: "warning" },
};

export const matchStatusOptions = (
	Object.keys(matchStatusMap) as MatchStatus[]
).map((value) => ({ value, label: matchStatusMap[value].label }));

export const lineTypeLabels: Record<InvoiceLineType, string> = {
	GOODS: "Hàng",
	FREIGHT: "Phí vào giá vốn",
	OTHER: "Phí khác",
};

export const chargeTypeOptions: SelectOption<"FREIGHT" | "OTHER">[] = [
	{
		value: "FREIGHT",
		label: "Phí vào giá vốn",
		description:
			"Vận chuyển, bốc xếp... của NCC: phân bổ vào giá vốn các dòng hàng.",
	},
	{
		value: "OTHER",
		label: "Phí khác",
		description: "Phí dịch vụ, khoản khác: không vào giá vốn hàng.",
	},
];

export const INVOICE_XML_TYPES = ["application/xml", "text/xml", ".xml"];
export const INVOICE_XML_MAX_BYTES = 5 * 1024 * 1024;
/** Tối đa phiếu nhập điền sẵn trong một lần tạo hoá đơn */
export const MAX_PREFILL_RECEIPTS = 50;

/** Mô tả một vấn đề đối chiếu cho người dùng */
export function describeMatchIssue(issue: MatchIssue, uom: string): string {
	switch (issue.code) {
		case "GR_NOT_POSTED":
			return issue.gr_status === "CANCELLED"
				? "Phiếu nhập đã huỷ"
				: "Phiếu nhập chưa ghi sổ";
		case "OTHER_VENDOR":
			return "Phiếu nhập của nhà cung cấp khác";
		case "NOT_FROM_PO":
			return "Phiếu nhập mua trực tiếp (hoá đơn đã ghi trên phiếu nhập)";
		case "CURRENCY_MISMATCH":
			return `Phiếu nhập dùng ${issue.gr_currency}, khác loại tiền hoá đơn`;
		case "OVER_INVOICED":
			return `Vượt lượng nhận — chỉ còn lập được ${formatNumber(issue.remaining)} ${uom}`;
		case "PRICE_VARIANCE":
			return issue.diff_pct === null
				? "Lệch giá (phiếu nhập giá 0)"
				: `Lệch giá ${signedPct(issue.diff_pct)} so với phiếu nhập`;
		case "QTY_OVER_ORDERED":
			return `Tổng lập hoá đơn ${formatNumber(issue.invoiced_qty_base)} vượt lượng đặt ${formatNumber(issue.ordered_qty_base)} (đơn vị chính)`;
	}
}

export function signedPct(value: string) {
	const n = Number(value);
	return `${n > 0 ? "+" : ""}${formatNumber(value)}%`;
}
