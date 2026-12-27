import type { RoleStatus } from "#/api/role-api";
import type { FilterOption } from "#/components/common/filter-select";
import type { StatusMap } from "#/components/common/status-badge";

export const roleStatusMap: StatusMap<RoleStatus> = {
	ACTIVE: { label: "Hoạt động", tone: "success" },
	DEACTIVATED: { label: "Ngưng sử dụng", tone: "neutral" },
};

export const roleStatusOptions: FilterOption<RoleStatus>[] = [
	{ value: "ACTIVE", label: roleStatusMap.ACTIVE.label },
	{ value: "DEACTIVATED", label: roleStatusMap.DEACTIVATED.label },
];

export const PERMISSION_GROUPS: { label: string; prefixes: string[] }[] = [
	{ label: "Người dùng", prefixes: ["USER_"] },
	{ label: "Vai trò", prefixes: ["ROLE_"] },
	{ label: "Kho bãi", prefixes: ["WAREHOUSE_"] },
	{ label: "Hàng hoá & đơn vị tính", prefixes: ["ITEM_"] },
	{ label: "Nhà cung cấp", prefixes: ["VENDOR_"] },
	{ label: "Phiếu mua hàng", prefixes: ["PURCHASE_ORDER_"] },
	{ label: "Hoá đơn nhà cung cấp", prefixes: ["VENDOR_INVOICE_"] },
	{ label: "Tồn kho & lô (QC)", prefixes: ["STOCK_VIEW", "LOT_"] },
	{ label: "Tồn đầu kỳ", prefixes: ["STOCK_OPENING_"] },
	{ label: "Nhập kho", prefixes: ["GOODS_RECEIPT_"] },
	{ label: "Chuyển kho", prefixes: ["STOCK_TRANSFER_"] },
	{ label: "Xuất kho", prefixes: ["STOCK_ISSUE_"] },
	{ label: "Điều chỉnh tồn", prefixes: ["STOCK_ADJUSTMENT_"] },
	{ label: "Kiểm kê", prefixes: ["STOCK_COUNT_"] },
	{
		label: "Khoá sổ & cảnh báo kho",
		prefixes: ["INVENTORY_PERIOD_", "STOCK_ALERT_"],
	},
	{ label: "Công thức (BOM)", prefixes: ["BOM_"] },
	{ label: "Lệnh sản xuất", prefixes: ["PRODUCTION_ORDER_"] },
	{ label: "In nhãn", prefixes: ["LABEL_"] },
	{ label: "Chế độ vận hành", prefixes: ["OPERATION_MODE_"] },
];

export const OTHER_PERMISSION_GROUP = "Khác";

export function groupPermissions<T extends { code: string }>(
	permissions: T[],
): { label: string; items: T[] }[] {
	const buckets = new Map<string, T[]>();
	for (const permission of permissions) {
		let best: { label: string; length: number } | undefined;
		for (const group of PERMISSION_GROUPS) {
			for (const prefix of group.prefixes) {
				if (
					permission.code.startsWith(prefix) &&
					prefix.length > (best?.length ?? 0)
				) {
					best = { label: group.label, length: prefix.length };
				}
			}
		}
		const label = best?.label ?? OTHER_PERMISSION_GROUP;
		buckets.set(label, [...(buckets.get(label) ?? []), permission]);
	}
	const order = [
		...PERMISSION_GROUPS.map((g) => g.label),
		OTHER_PERMISSION_GROUP,
	];
	return order
		.filter((label) => buckets.has(label))
		.map((label) => ({ label, items: buckets.get(label) ?? [] }));
}
