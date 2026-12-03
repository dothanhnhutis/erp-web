import type { PoStatus, StockDocStatus } from "#/api/purchase-order-api";
import type { Currency } from "#/api/types";
import type { SelectOption } from "#/components/common/form-fields";
import type { StatusMap } from "#/components/common/status-badge";

export const poStatusMap: StatusMap<PoStatus> = {
	DRAFT: { label: "Nháp", tone: "neutral" },
	CONFIRMED: { label: "Đã xác nhận", tone: "info" },
	PARTIALLY_RECEIVED: { label: "Nhận một phần", tone: "warning" },
	RECEIVED: { label: "Đã nhận đủ", tone: "success" },
	CANCELLED: { label: "Đã huỷ", tone: "danger" },
};

export const poStatusOptions = (Object.keys(poStatusMap) as PoStatus[]).map(
	(value) => ({ value, label: poStatusMap[value].label }),
);

/** Phiếu đang chờ nhận hàng: chỉ sửa được ngày giao dự kiến và ghi chú */
export function isOpenPo(status: PoStatus) {
	return status === "CONFIRMED" || status === "PARTIALLY_RECEIVED";
}

export const stockDocStatusMap: StatusMap<StockDocStatus> = {
	DRAFT: { label: "Nháp", tone: "neutral" },
	POSTED: { label: "Đã ghi sổ", tone: "success" },
	CANCELLED: { label: "Đã huỷ", tone: "danger" },
};

export const currencyOptions: SelectOption<Currency>[] = [
	{ value: "VND", label: "VND — Việt Nam đồng" },
	{ value: "USD", label: "USD — Đô la Mỹ" },
];

// Giới hạn số (khớp NUMERIC của BE)
export const QTY_LIMIT = { scale: 3, intDigits: 12 };
export const PRICE_LIMIT = { scale: 4, intDigits: 11, allowZero: true };
export const VAT_LIMIT = { scale: 2, intDigits: 3, allowZero: true };
export const MONEY_LIMIT = { scale: 2, intDigits: 13, allowZero: true };
export const RATE_LIMIT = { scale: 6, intDigits: 9 };
