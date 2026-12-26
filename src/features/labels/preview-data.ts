import type { QueryClient } from "@tanstack/react-query";
import globalServices from "#/api/global";
import type { Label, LabelKind, LotDetail, Package } from "#/api/lot-api";
import {
	lotDetailQueryOptions,
	lotPackagesQueryOptions,
} from "#/features/lots/queries";

export const PREVIEW_LIMIT = 24;

export type PreviewRequest = {
	kind: LabelKind;
	ids: string[];
	lotIds?: string[];
};

const previewOnly = { print_id: "", is_reprint: false } as const;

function packageLabel(lot: LotDetail, packages: Package[], p: Package): Label {
	const active = packages.filter((x) => x.status === "ACTIVE");
	return {
		...previewOnly,
		target_id: p.id,
		barcode: p.package_code,
		package: {
			package_code: p.package_code,
			package_index: active.filter((x) => x.seq_no <= p.seq_no).length,
			package_total: active.length,
			qty_base: p.qty_base,
			base_uom_code: lot.item.base_uom_code,
			item_code: lot.item.code,
			item_name: lot.item.name,
			lot_code: lot.lot_code,
			lot_status: lot.status,
			vendor_lot_code: lot.vendor_lot?.vendor_lot_code ?? null,
			market_lot_code: lot.market_lot_code,
			manufacturer: lot.vendor_lot?.manufacturer ?? null,
			mfg_date: lot.mfg_date ?? lot.vendor_lot?.mfg_date ?? null,
			expiry_date: lot.expiry_date ?? lot.vendor_lot?.expiry_date ?? null,
			source_number: lot.source?.number ?? null,
			received_at: lot.received_at,
		},
	};
}

function lotLabel(lot: LotDetail): Label {
	return {
		...previewOnly,
		target_id: lot.id,
		barcode: lot.lot_code,
		lot_status: {
			lot_code: lot.lot_code,
			item_code: lot.item.code,
			item_name: lot.item.name,
			status: lot.status,
			status_at: null,
			status_by: null,
			vendor_lot_code: lot.vendor_lot?.vendor_lot_code ?? null,
			market_lot_code: lot.market_lot_code,
			qty_base: lot.qty_base,
			base_uom_code: lot.item.base_uom_code,
			manufacturer: lot.vendor_lot?.manufacturer ?? null,
			mfg_date: lot.mfg_date ?? lot.vendor_lot?.mfg_date ?? null,
			expiry_date: lot.expiry_date ?? lot.vendor_lot?.expiry_date ?? null,
			source_number: lot.source?.number ?? null,
			received_at: lot.received_at,
		},
	};
}

export async function fetchPreviewLabels(
	queryClient: QueryClient,
	{ kind, ids, lotIds = [] }: PreviewRequest,
): Promise<Label[]> {
	const head = ids.slice(0, PREVIEW_LIMIT);
	const lot = (id: string) =>
		queryClient.ensureQueryData(lotDetailQueryOptions(id));

	if (kind === "LOT_STATUS")
		return (await Promise.all(head.map(lot))).map(lotLabel);

	if (kind === "BIN")
		return Promise.all(
			head.map(async (id) => {
				const { data: b } = await globalServices.warehouse.getBin(id);
				return {
					...previewOnly,
					target_id: b.id,
					barcode: `${b.location.code}/${b.zone.code}/${b.code}`,
					bin: {
						id: b.id,
						code: b.code,
						name: b.name,
						bin_type: b.bin_type,
						zone: b.zone,
						location: b.location,
						is_usable: b.is_usable,
					},
				};
			}),
		);

	const lots = await Promise.all(
		lotIds.map(async (id) => ({
			lot: await lot(id),
			packages: await queryClient.ensureQueryData(lotPackagesQueryOptions(id)),
		})),
	);
	const byId = new Map(
		lots.flatMap(({ lot, packages }) =>
			packages.map((p) => [p.id, packageLabel(lot, packages, p)] as const),
		),
	);
	return head.flatMap((id) => byId.get(id) ?? []);
}
