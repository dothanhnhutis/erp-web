import type {
	DossierBatch,
	DossierMaterial,
	DossierMissing,
	ProductionDossier,
} from "#/api/production-order-api";

export const missingLabels: Record<DossierMissing, string> = {
	COA: "Thiếu COA",
	INVOICE: "Thiếu hoá đơn",
};

export const isIncomplete = (material: DossierMaterial) =>
	material.missing.length > 0;

export const incompleteCount = (batch: DossierBatch) =>
	batch.materials.filter(isIncomplete).length;

export function missingSummary(batches: readonly DossierBatch[]) {
	const lots = new Map<string, readonly DossierMissing[]>();
	for (const batch of batches)
		for (const m of batch.materials)
			if (isIncomplete(m)) lots.set(m.lot.id, m.missing);
	const count = (kind: DossierMissing) =>
		[...lots.values()].filter((missing) => missing.includes(kind)).length;
	return { lots: lots.size, coa: count("COA"), invoice: count("INVOICE") };
}

export function producedBatchId(
	dossier: ProductionDossier,
	material: DossierMaterial,
) {
	const id = material.produced_by_order_id;
	return id && dossier.batches.some((b) => b.order.id === id) ? id : undefined;
}

export const coaTarget = (material: DossierMaterial) =>
	material.vendor_lot
		? ({ kind: "vendor-lot", id: material.vendor_lot.id } as const)
		: ({ kind: "lot", id: material.lot.id } as const);

export function invoiceTarget(material: DossierMaterial) {
	const invoice =
		material.invoices.find((i) => i.source === "GOODS_RECEIPT") ??
		material.invoices[0];
	if (!invoice) return { kind: "lot", id: material.lot.id } as const;
	return invoice.source === "GOODS_RECEIPT"
		? ({ kind: "goods-receipt", id: invoice.id } as const)
		: ({ kind: "vendor-invoice", id: invoice.id } as const);
}

export type DossierTarget =
	| ReturnType<typeof coaTarget>
	| ReturnType<typeof invoiceTarget>;
