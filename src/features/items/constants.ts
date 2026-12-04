import type { DocType, UomDimension } from "#/api/item-api";
import type { ItemType } from "#/api/vendor-api";
import type { SelectOption } from "#/components/common/form-fields";
import type { StatusMap } from "#/components/common/status-badge";

/** Mã hàng hoá tối đa 40 ký tự */
export const ITEM_CODE_MAX = 40;

export const ITEM_TYPES = [
	"RAW_MATERIAL",
	"PACKAGING",
	"FINISHED_GOOD",
	"SEMI_FINISHED",
	"SOLVENT",
] as const satisfies readonly ItemType[];

export const itemTypeLabels: Record<ItemType, string> = {
	RAW_MATERIAL: "Nguyên liệu",
	PACKAGING: "Bao bì",
	FINISHED_GOOD: "Thành phẩm",
	SEMI_FINISHED: "Bán thành phẩm",
	SOLVENT: "Dung môi",
};

export const itemTypeOptions: SelectOption<ItemType>[] = (
	Object.keys(itemTypeLabels) as ItemType[]
).map((value) => ({ value, label: itemTypeLabels[value] }));

export const itemTypeMap: StatusMap<ItemType> = {
	RAW_MATERIAL: { label: itemTypeLabels.RAW_MATERIAL, tone: "info" },
	PACKAGING: { label: itemTypeLabels.PACKAGING, tone: "neutral" },
	FINISHED_GOOD: { label: itemTypeLabels.FINISHED_GOOD, tone: "success" },
	SEMI_FINISHED: { label: itemTypeLabels.SEMI_FINISHED, tone: "warning" },
	SOLVENT: { label: itemTypeLabels.SOLVENT, tone: "danger" },
};

export const dimensionLabels: Record<UomDimension, string> = {
	MASS: "Khối lượng",
	VOLUME: "Thể tích",
	LENGTH: "Chiều dài",
	COUNT: "Đếm",
	PACK: "Bao bì",
};

/** Đơn vị mốc của từng nhóm (`ratio_to_anchor` tính theo đơn vị này) */
export const dimensionAnchor: Record<UomDimension, string | null> = {
	MASS: "g",
	VOLUME: "mL",
	LENGTH: "mm",
	COUNT: "cái",
	PACK: null,
};

export const dimensionOptions: SelectOption<UomDimension>[] = (
	Object.keys(dimensionLabels) as UomDimension[]
).map((value) => ({
	value,
	label: dimensionLabels[value],
	description:
		value === "PACK"
			? "Thùng, hộp, chai... — quy đổi khai báo theo từng hàng hoá"
			: `Mốc: ${dimensionAnchor[value]}`,
}));

export const docTypeLabels: Record<DocType, string> = {
	MSDS: "MSDS / SDS",
	TDS: "TDS",
	COMPOSITION: "Bảng thành phần",
	SPECIFICATION: "Tiêu chuẩn kỹ thuật",
	CERTIFICATE: "Chứng nhận",
	OTHER: "Khác",
};

export const docTypeOptions: SelectOption<DocType>[] = [
	{ value: "MSDS", label: "MSDS / SDS", description: "Phiếu an toàn hoá chất" },
	{ value: "TDS", label: "TDS", description: "Tài liệu kỹ thuật" },
	{ value: "COMPOSITION", label: "Bảng thành phần" },
	{ value: "SPECIFICATION", label: "Tiêu chuẩn kỹ thuật" },
	{
		value: "CERTIFICATE",
		label: "Chứng nhận",
		description: "Halal, ISO, hữu cơ... (nhiều bản cùng hiệu lực)",
	},
	{ value: "OTHER", label: "Khác" },
];
