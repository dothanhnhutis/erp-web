import type {
	CreditableLine,
	CustomerInvoiceLineInput,
	InvoiceableLine,
} from "#/api/customer-invoice-api";
import type { Currency } from "#/api/types";
import { dec } from "#/lib/decimal";

export type PickLine = {
	id: string;
	docId: string;
	docNumber: string;
	docDate: string;
	orderNumber: string | null;
	lineNo: number;
	itemCode: string;
	itemName: string;
	lotCode: string | null;
	uomCode: string;
	remainingQty: string;
	unitPrice: string | null;
	vatRate: string;
	currency: Currency | null;
};

export type PickGroup = {
	docId: string;
	docNumber: string;
	docDate: string;
	orderNumbers: string[];
	currencies: Currency[];
	lines: PickLine[];
	amount: string;
	unpriced: number;
};

export const fromInvoiceable = (l: InvoiceableLine): PickLine => ({
	id: l.issue_line_id,
	docId: l.issue_id,
	docNumber: l.issue_number,
	docDate: l.issued_at,
	orderNumber: l.so_number,
	lineNo: l.line_no,
	itemCode: l.item.code,
	itemName: l.item.name,
	lotCode: l.lot_code,
	uomCode: l.uom_code,
	remainingQty: l.remaining_qty,
	unitPrice: l.unit_price,
	vatRate: l.vat_rate_pct,
	currency: l.currency,
});

export const fromCreditable = (l: CreditableLine): PickLine => ({
	id: l.return_line_id,
	docId: l.return_id,
	docNumber: l.return_number,
	docDate: l.returned_at,
	orderNumber: null,
	lineNo: l.line_no,
	itemCode: l.item.code,
	itemName: l.item.name,
	lotCode: l.lot_code,
	uomCode: l.uom_code,
	remainingQty: l.remaining_qty,
	unitPrice: l.unit_price,
	vatRate: l.vat_rate_pct,
	currency: null,
});

export function groupPickLines(lines: readonly PickLine[]): PickGroup[] {
	const map = new Map<string, PickGroup>();
	for (const line of lines) {
		const group = map.get(line.docId) ?? {
			docId: line.docId,
			docNumber: line.docNumber,
			docDate: line.docDate,
			orderNumbers: [],
			currencies: [],
			lines: [],
			amount: "0",
			unpriced: 0,
		};
		group.lines.push(line);
		if (line.orderNumber && !group.orderNumbers.includes(line.orderNumber))
			group.orderNumbers.push(line.orderNumber);
		if (line.currency && !group.currencies.includes(line.currency))
			group.currencies.push(line.currency);
		if (line.unitPrice === null) group.unpriced += 1;
		else
			group.amount = dec.add(
				group.amount,
				dec.mul(line.remainingQty, line.unitPrice, 2),
			);
		map.set(line.docId, group);
	}
	return [...map.values()]
		.map((g) => ({ ...g, lines: g.lines.sort((a, b) => a.lineNo - b.lineNo) }))
		.sort(
			(a, b) =>
				a.docDate.localeCompare(b.docDate) ||
				a.docNumber.localeCompare(b.docNumber),
		);
}

export type GroupState = "all" | "some" | "none";

export function groupState(
	group: PickGroup,
	selected: readonly string[],
): GroupState {
	const count = group.lines.filter((l) => selected.includes(l.id)).length;
	if (count === 0) return "none";
	return count === group.lines.length ? "all" : "some";
}

export function toggleGroup(
	group: PickGroup,
	selected: readonly string[],
	checked: boolean,
): string[] {
	const ids = group.lines.map((l) => l.id);
	const rest = selected.filter((id) => !ids.includes(id));
	return checked ? [...rest, ...ids] : rest;
}

export function toggleLine(
	selected: readonly string[],
	id: string,
	checked: boolean,
): string[] {
	const rest = selected.filter((x) => x !== id);
	return checked ? [...rest, id] : rest;
}

export function selectedCurrencies(
	groups: readonly PickGroup[],
	selected: readonly string[],
): Currency[] {
	const found = new Set<Currency>();
	for (const g of groups)
		for (const l of g.lines)
			if (l.currency && selected.includes(l.id)) found.add(l.currency);
	return [...found];
}

export function pickSelection(
	groups: readonly PickGroup[],
	selected: readonly string[],
	lineKey: "issue_line_id" | "return_line_id",
): { docIds: string[]; lines: CustomerInvoiceLineInput[] } {
	const docIds: string[] = [];
	const lines: CustomerInvoiceLineInput[] = [];
	for (const group of groups) {
		const state = groupState(group, selected);
		if (state === "all") docIds.push(group.docId);
		else if (state === "some")
			for (const line of group.lines)
				if (selected.includes(line.id))
					lines.push({
						[lineKey]: line.id,
						qty: line.remainingQty,
						unit_price: line.unitPrice ?? undefined,
						vat_rate_pct: line.vatRate,
					});
	}
	return { docIds, lines };
}
