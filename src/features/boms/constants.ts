import type { Bom, BomStatus } from "#/api/bom-api";
import type { ProductionType } from "#/api/production-order-api";
import type { ItemType } from "#/api/stock-types";
import type { SelectOption } from "#/components/common/form-fields";
import type { StatusMap } from "#/components/common/status-badge";
import { dec } from "#/lib/decimal";

export const productionTypeLabels: Record<ProductionType, string> = {
	COMPOUNDING: "Pha chế",
	PACKAGING: "Chiết rót – đóng gói",
};

export const productionTypeOptions: SelectOption<ProductionType>[] = (
	Object.keys(productionTypeLabels) as ProductionType[]
).map((value) => ({ value, label: productionTypeLabels[value] }));

export const outputItemTypes: Record<ProductionType, readonly ItemType[]> = {
	COMPOUNDING: ["SEMI_FINISHED", "FINISHED_GOOD"],
	PACKAGING: ["FINISHED_GOOD"],
};

export const componentItemTypes: Record<ProductionType, readonly ItemType[]> = {
	COMPOUNDING: ["RAW_MATERIAL", "SOLVENT", "SEMI_FINISHED"],
	PACKAGING: ["SEMI_FINISHED", "PACKAGING"],
};

export const bomStatusMap: StatusMap<BomStatus> = {
	DRAFT: { label: "Nháp", tone: "neutral" },
	ACTIVE: { label: "Đang dùng", tone: "success" },
	OBSOLETE: { label: "Ngưng dùng", tone: "danger" },
};

export type BomDisplayStatus = BomStatus | "PENDING";

export const bomDisplayMap: StatusMap<BomDisplayStatus> = {
	...bomStatusMap,
	PENDING: { label: "Chờ duyệt", tone: "warning" },
};

export const bomDisplayStatus = (
	bom: Pick<Bom, "status" | "submitted">,
): BomDisplayStatus =>
	bom.status === "DRAFT" && bom.submitted ? "PENDING" : bom.status;

export const BOM_QTY_LIMIT = { scale: 3, intDigits: 12 };
export const BOM_QTY_MESSAGE =
	"Lượng phải lớn hơn 0, tối đa 12 chữ số phần nguyên và 3 chữ số thập phân";
export const PERCENT_LIMIT = { scale: 2, intDigits: 3, allowZero: true };
export const MAX_PHASES = 50;
export const MAX_LINES = 500;
export const PHASE_CODE_RE = /^[A-Z0-9][A-Z0-9._-]{0,9}$/;

export function rateToPercent(rate: string | null | undefined) {
	if (!rate || dec.isZero(rate)) return "";
	return dec.mul(rate, 100);
}

export function percentToRate(pct: string) {
	if (!pct.trim()) return "0";
	return dec.div(pct, 100, 4);
}
