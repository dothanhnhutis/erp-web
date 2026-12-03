import type { BinType, ZoneType } from "#/api/warehouse-api";
import type { SelectOption } from "#/components/common/form-fields";
import type { StatusMap } from "#/components/common/status-badge";
import { itemTypeLabels, itemTypeOptions } from "#/features/items/constants";

/** Mã kho / khu vực / vị trí tối đa 20 ký tự */
export const WAREHOUSE_CODE_MAX = 20;

/** Loại khu vực = loại hàng được cất ở đó */
export const zoneTypeLabels: Record<ZoneType, string> = itemTypeLabels;
export const zoneTypeOptions: SelectOption<ZoneType>[] = itemTypeOptions;

export const binTypeLabels: Record<BinType, string> = {
	TEMPORARY: "Tạm trữ",
	PRESERVATION: "Bảo quản",
	DISPOSAL: "Loại bỏ",
	RETURNS: "Hàng trả về",
};

export const binTypeOptions: SelectOption<BinType>[] = [
	{
		value: "TEMPORARY",
		label: "Tạm trữ",
		description: "Hàng mới nhập, đang chờ QC hoặc chờ cất",
	},
	{
		value: "PRESERVATION",
		label: "Bảo quản",
		description: "Hàng đã duyệt QC, sẵn sàng xuất",
	},
	{ value: "DISPOSAL", label: "Loại bỏ", description: "Hàng QC không đạt" },
	{ value: "RETURNS", label: "Hàng trả về" },
];

export const binTypeMap: StatusMap<BinType> = {
	TEMPORARY: { label: "Tạm trữ", tone: "warning" },
	PRESERVATION: { label: "Bảo quản", tone: "success" },
	DISPOSAL: { label: "Loại bỏ", tone: "danger" },
	RETURNS: { label: "Hàng trả về", tone: "info" },
};
