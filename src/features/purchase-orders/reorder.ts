import type { PurchaseOrderDetail } from "#/api/purchase-order-api";

export function moveId(ids: string[], from: number, to: number): string[] {
	const next = [...ids];
	const [id] = next.splice(from, 1);
	if (id !== undefined) next.splice(to, 0, id);
	return next;
}

export function reorderLines(
	po: PurchaseOrderDetail,
	lineIds: string[],
): PurchaseOrderDetail {
	const byId = new Map(po.lines.map((line) => [line.id, line]));
	return {
		...po,
		lines: lineIds.flatMap((id, i) => {
			const line = byId.get(id);
			return line ? { ...line, line_no: i + 1 } : [];
		}),
	};
}
