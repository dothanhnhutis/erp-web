import globalServices from "#/api/global";
import type { OrderMaterial } from "#/api/production-order-api";
import type { IssueLineInput } from "#/api/stock-issue-api";
import { formatNumber } from "#/lib/format";

const toScale3 = (value: string, round: "up" | "down") => {
	const n = Number(value) * 1000;
	const scaled = round === "up" ? Math.ceil(n - 1e-6) : Math.floor(n + 1e-6);
	return String(scaled / 1000);
};

export const issueQtyOf = (qtyBase: string) => toScale3(qtyBase, "up");

export function lineIdsByMaterial(
	lines: { id: string; material_id: string | null }[],
	materials: { id: string }[],
) {
	const position = new Map(materials.map((m, i) => [m.id, i]));
	const of = (line: { material_id: string | null }) =>
		position.get(line.material_id ?? "") ?? materials.length;
	return [...lines].sort((a, b) => of(a) - of(b)).map((l) => l.id);
}

export type MaterialPickRequest = { material: OrderMaterial; qty: string };

export async function pickMaterialLines(
	orderId: string,
	requests: MaterialPickRequest[],
): Promise<{ lines: IssueLineInput[]; problems: string[] }> {
	const { data } = await globalServices.stock.pickSuggestions({
		issue_type: "PRODUCTION",
		production_order_id: orderId,
		lines: requests.map((r) => ({
			item_id: r.material.item.id,
			material_id: r.material.id,
			qty: r.qty,
		})),
	});
	const lines: IssueLineInput[] = [];
	const problems: string[] = [];
	for (const s of data) {
		const req = requests[s.line - 1];
		if (!req) continue;
		const code = req.material.item.code;
		if (s.error) problems.push(`${code}: ${s.error}`);
		else if (Number(s.short_qty_base ?? 0) > 0)
			problems.push(
				`${code}: thiếu ${formatNumber(s.short_qty_base)} ${req.material.item.base_uom_code}`,
			);
		for (const p of s.picks) {
			const qty = toScale3(p.qty, "down");
			if (Number(qty) <= 0) continue;
			lines.push({
				item_id: req.material.item.id,
				lot_id: p.lot.id,
				storage_bin_id: p.bin.id,
				uom_id: p.uom_id,
				qty,
				material_id: req.material.id,
			});
		}
	}
	return { lines, problems };
}
