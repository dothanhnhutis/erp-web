import globalServices from "#/api/global";
import type { OrderMaterial } from "#/api/production-order-api";
import type { IssueLineInput } from "#/api/stock-issue-api";
import { formatNumber } from "#/lib/format";

/** Lượng dòng xuất: tối đa 3 chữ số thập phân (NUMERIC(15,3) của BE) */
const toScale3 = (value: string, round: "up" | "down") => {
	const n = Number(value) * 1000;
	const scaled = round === "up" ? Math.ceil(n - 1e-6) : Math.floor(n + 1e-6);
	return String(scaled / 1000);
};

/** Lượng mặc định cần xuất cho dòng định mức (đơn vị chính, làm tròn lên 3 chữ số thập phân) */
export const issueQtyOf = (qtyBase: string) => toScale3(qtyBase, "up");

export type MaterialPickRequest = { material: OrderMaterial; qty: string };

/**
 * Dòng xuất cho các dòng định mức: lô / vị trí theo FEFO, ưu tiên lô lệnh đang giữ (BE gợi ý).
 * Đơn vị chính. `problems`: dòng lỗi / thiếu tồn (vẫn trả phần lấy được).
 */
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
