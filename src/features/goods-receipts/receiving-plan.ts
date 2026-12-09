import type { PurchaseOrderDetail } from "#/api/purchase-order-api";
import type { Bin, Zone, ZoneType } from "#/api/warehouse-api";
import { itemTypeLabels } from "#/features/items/constants";
import { dec } from "#/lib/decimal";

/** Dòng PO còn phải nhận (sẽ được điền sẵn vào phiếu nhập) */
export type PendingPoLine = {
	poNumber: string;
	lineNo: number;
	itemCode: string;
	itemName: string;
};

/** Một loại khu mà các dòng PO cần, cùng vị trí nhận mặc định / vấn đề của kho nhận */
export type ReceivingNeed = {
	zoneType: ZoneType;
	label: string;
	lines: PendingPoLine[];
	/** Vị trí tạm trữ BE sẽ dùng nếu không chọn (khu mã nhỏ nhất, vị trí mã nhỏ nhất) */
	defaultBin: Bin | null;
	/** `null` = nhận được; có lỗi → BE từ chối điền sẵn */
	problem: string | null;
};

/** Dòng PO còn lại > 0 của các PO đã chọn, theo loại khu (= loại hàng) */
export function pendingLinesByZone(orders: readonly PurchaseOrderDetail[]) {
	const out = new Map<ZoneType, PendingPoLine[]>();
	for (const po of orders) {
		for (const l of po.lines) {
			if (dec.sign(dec.sub(l.ordered_qty_base, l.received_qty)) <= 0) continue;
			const zoneType = l.item.item_type as ZoneType;
			const list = out.get(zoneType) ?? [];
			list.push({
				poNumber: po.po_number,
				lineNo: l.line_no,
				itemCode: l.item.code,
				itemName: l.item.name,
			});
			out.set(zoneType, list);
		}
	}
	return out;
}

/**
 * Với kho nhận: mỗi loại khu cần có ít nhất một khu đang dùng và một vị trí tạm trữ đang dùng
 * (giống BE lúc điền sẵn). `zones` / `temporaryBins` = khu / vị trí tạm trữ đang dùng của kho.
 */
export function receivingPlan(
	pending: Map<ZoneType, PendingPoLine[]>,
	locationCode: string,
	zones: readonly Zone[],
	temporaryBins: readonly Bin[],
): ReceivingNeed[] {
	const zoneById = new Map(zones.map((z) => [z.id, z]));
	const sortedBins = [...temporaryBins]
		.filter((b) => b.is_usable && b.bin_type === "TEMPORARY")
		.sort(
			(a, b) =>
				a.zone.code.localeCompare(b.zone.code) || a.code.localeCompare(b.code),
		);
	return [...pending.entries()].map(([zoneType, lines]) => {
		const label = itemTypeLabels[zoneType];
		const hasZone = zones.some((z) => z.zone_type === zoneType && z.is_usable);
		const defaultBin =
			sortedBins.find((b) => zoneById.get(b.zone.id)?.zone_type === zoneType) ??
			null;
		const problem = !hasZone
			? `Kho ${locationCode} chưa có khu vực "${label}" đang dùng`
			: !defaultBin
				? `Khu "${label}" của kho ${locationCode} chưa có vị trí tạm trữ đang dùng`
				: null;
		return { zoneType, label, lines, defaultBin, problem };
	});
}
