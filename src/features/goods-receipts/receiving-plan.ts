import type { PurchaseOrderDetail } from "#/api/purchase-order-api";
import type { BinType } from "#/api/stock-types";
import type { Bin, Zone, ZoneType } from "#/api/warehouse-api";
import { itemTypeLabels } from "#/features/items/constants";
import { dec } from "#/lib/decimal";

export const receivingBinNames: Partial<Record<BinType, string>> = {
	TEMPORARY: "vị trí tạm trữ",
	PRESERVATION: "vị trí lưu trữ",
};

export type PendingPoLine = {
	poNumber: string;
	lineNo: number;
	itemCode: string;
	itemName: string;
};

export type ReceivingNeed = {
	zoneType: ZoneType;
	label: string;
	lines: PendingPoLine[];
	defaultBin: Bin | null;
	problem: string | null;
};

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

export function receivingPlan(
	pending: Map<ZoneType, PendingPoLine[]>,
	locationCode: string,
	zones: readonly Zone[],
	bins: readonly Bin[],
	binType: BinType = "TEMPORARY",
): ReceivingNeed[] {
	const zoneById = new Map(zones.map((z) => [z.id, z]));
	const sortedBins = [...bins]
		.filter((b) => b.is_usable && b.bin_type === binType)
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
				? `Khu "${label}" của kho ${locationCode} chưa có ${receivingBinNames[binType]} đang dùng`
				: null;
		return { zoneType, label, lines, defaultBin, problem };
	});
}
