import type { RecallCustomer } from "#/api/lot-api";
import { dec } from "#/lib/decimal";

export const NO_RECIPIENT = "Không ghi bên nhận";

export const recipientName = (c: Pick<RecallCustomer, "name">) =>
	c.name ?? NO_RECIPIENT;

const recipientKey = (c: Pick<RecallCustomer, "customer" | "name">) =>
	c.customer?.id ?? `text:${c.name ?? ""}`;

export const recallKey = (
	c: Pick<RecallCustomer, "customer" | "name" | "item">,
) => `${recipientKey(c)}|${c.item.id}`;

export const stillHolding = (c: Pick<RecallCustomer, "outstanding_qty_base">) =>
	dec.sign(c.outstanding_qty_base) > 0;

export type RecallTotal = {
	item: RecallCustomer["item"];
	issued: string;
	returned: string;
	outstanding: string;
};

export function recallTotals(customers: readonly RecallCustomer[]) {
	const totals = new Map<string, RecallTotal>();
	for (const c of customers) {
		const t = totals.get(c.item.id) ?? {
			item: c.item,
			issued: "0",
			returned: "0",
			outstanding: "0",
		};
		totals.set(c.item.id, {
			item: t.item,
			issued: dec.add(t.issued, c.issued_qty_base),
			returned: dec.add(t.returned, c.returned_qty_base),
			outstanding: dec.add(t.outstanding, dec.positive(c.outstanding_qty_base)),
		});
	}
	return [...totals.values()].sort((a, b) =>
		a.item.code.localeCompare(b.item.code),
	);
}

export const recipientCount = (customers: readonly RecallCustomer[]) =>
	new Set(customers.map(recipientKey)).size;
