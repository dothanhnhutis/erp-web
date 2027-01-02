import type { ScanResult } from "#/api/lot-api";
import type { BinType, LotStatus } from "#/api/stock-types";
import type {
	LotBinOption,
	LotOption,
} from "#/features/lots/components/lot-combobox";
import { lotStatusMap } from "#/features/stock-docs/constants";
import type { BinOption } from "#/features/warehouse/components/warehouse-comboboxes";
import { dec } from "#/lib/decimal";

export type ScanPrefill = {
	code: string;
	kind: "PACKAGE" | "LOT";
	lot: LotOption;
	bins: LotBinOption[];
	from: LotBinOption | null;
	qty?: string;
	packageCode?: string;
};

export function prefillFromScan(
	result: ScanResult,
	options: {
		allowedBinTypes?: readonly BinType[];
		preferBinId?: string;
	} = {},
): ScanPrefill | null {
	if (result.kind !== "PACKAGE" && result.kind !== "LOT") return null;
	const lot = result.lot;
	const bins: LotBinOption[] = lot.balances
		.filter(
			(b) =>
				dec.sign(b.qty_base) > 0 &&
				b.bin.is_usable &&
				(!options.allowedBinTypes ||
					options.allowedBinTypes.includes(b.bin.bin_type)),
		)
		.map((b) => ({ bin: b.bin, qty_base: b.qty_base }));
	const preferred = options.preferBinId
		? bins.find((b) => b.bin.id === options.preferBinId)
		: undefined;
	return {
		code: result.code,
		kind: result.kind,
		lot: {
			id: lot.id,
			lot_code: lot.lot_code,
			status: lot.status,
			expiry_date: lot.expiry_date,
			is_expired: lot.is_expired,
			sale_blocked: lot.sale_blocked,
			item: lot.item,
			qty_base: lot.qty_base,
		},
		bins,
		from: preferred ?? (bins.length === 1 ? (bins[0] ?? null) : null),
		qty: result.kind === "PACKAGE" ? result.package.qty_base : undefined,
		packageCode:
			result.kind === "PACKAGE" ? result.package.package_code : undefined,
	};
}

export function binFromScan(result: ScanResult): BinOption | null {
	return result.kind === "BIN" ? result.bin : null;
}

export function lotBinFromScan(
	result: ScanResult,
	bins: readonly LotBinOption[],
): LotBinOption | null {
	if (result.kind !== "BIN") return null;
	return bins.find((b) => b.bin.id === result.bin.id) ?? null;
}

export function describeScan(result: ScanResult) {
	switch (result.kind) {
		case "PACKAGE":
			return `Thùng ${result.package.package_code} · ${result.lot.item.code}`;
		case "LOT":
			return `Lô ${result.lot.lot_code} · ${result.lot.item.code}`;
		case "BIN":
			return `Vị trí ${result.code}`;
		case "ITEM":
			return `Hàng ${result.item.code} — ${result.item.name}`;
		case "ORDER":
			return `Lệnh sản xuất ${result.order.order_number}`;
	}
}

export type ScanSubject = { name: string; code?: string; note?: string };

export function scanSubject(result: ScanResult): ScanSubject {
	switch (result.kind) {
		case "PACKAGE":
			return {
				name: result.lot.item.name,
				code: result.lot.item.code,
				note: `Thùng ${result.package.package_code}`,
			};
		case "LOT":
			return {
				name: result.lot.item.name,
				code: result.lot.item.code,
				note: `Lô ${result.lot.lot_code}`,
			};
		case "BIN":
			return { name: `Vị trí ${result.code}` };
		case "ITEM":
			return { name: result.item.name, code: result.item.code };
		case "ORDER":
			return { name: `Lệnh sản xuất ${result.order.order_number}` };
	}
}

export function lotProblem(
	lot: Pick<LotOption, "lot_code" | "status" | "is_expired" | "sale_blocked">,
	options: {
		allowedStatuses?: readonly LotStatus[];
		rejectExpired?: boolean;
		rejectSaleBlocked?: boolean;
	},
) {
	if (options.allowedStatuses && !options.allowedStatuses.includes(lot.status))
		return `Lô ${lot.lot_code} đang "${lotStatusMap[lot.status].label}", không dùng được cho phiếu này`;
	if (options.rejectExpired && lot.is_expired)
		return `Lô ${lot.lot_code} đã hết hạn`;
	if (options.rejectSaleBlocked && lot.sale_blocked)
		return `Lô ${lot.lot_code} có dùng lô nguyên liệu hết hạn, chưa có kết quả kiểm nghiệm đạt nên chưa bán được`;
	return null;
}
