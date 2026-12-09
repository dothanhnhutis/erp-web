import type { ScanResult } from "#/api/lot-api";
import type { BinType, LotStatus } from "#/api/stock-types";
import type {
	LotBinOption,
	LotOption,
} from "#/features/lots/components/lot-combobox";
import { lotStatusMap } from "#/features/stock-docs/constants";
import type { BinOption } from "#/features/warehouse/components/warehouse-comboboxes";
import { dec } from "#/lib/decimal";

/** Dữ liệu điền sẵn dòng phiếu từ nhãn thùng / nhãn lô */
export type ScanPrefill = {
	/** Mã đã quét (chuẩn hoá) */
	code: string;
	kind: "PACKAGE" | "LOT";
	lot: LotOption;
	/** Vị trí lô đang có tồn (đã lọc theo loại vị trí được phép) */
	bins: LotBinOption[];
	/** Vị trí chọn sẵn: đúng vị trí ưu tiên, hoặc lô chỉ nằm ở một vị trí */
	from: LotBinOption | null;
	/** Lượng danh nghĩa của thùng (đơn vị cơ sở); quét nhãn lô → không có */
	qty?: string;
	packageCode?: string;
};

/**
 * Kết quả quét → lô / vị trí / SL cho dòng phiếu. Nhãn vị trí / mã hàng → `null`.
 * `allowedBinTypes`: chỉ lấy vị trí đúng loại (vd xuất bán: vị trí lưu trữ).
 * `preferBinId`: vị trí vừa quét nhãn → chọn nếu lô có tồn ở đó.
 */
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

/** Nhãn vị trí → lựa chọn cho `BinCombobox` */
export function binFromScan(result: ScanResult): BinOption | null {
	return result.kind === "BIN" ? result.bin : null;
}

/** Vị trí lô đang có tồn khớp nhãn vị trí vừa quét */
export function lotBinFromScan(
	result: ScanResult,
	bins: readonly LotBinOption[],
): LotBinOption | null {
	if (result.kind !== "BIN") return null;
	return bins.find((b) => b.bin.id === result.bin.id) ?? null;
}

/** Thông báo ngắn cho mã đã quét */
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
	}
}

/** Lô quét được không dùng được cho phiếu (trạng thái QC / hết hạn) → lý do; dùng được → `null` */
export function lotProblem(
	lot: Pick<LotOption, "lot_code" | "status" | "is_expired">,
	options: { allowedStatuses?: readonly LotStatus[]; rejectExpired?: boolean },
) {
	if (options.allowedStatuses && !options.allowedStatuses.includes(lot.status))
		return `Lô ${lot.lot_code} đang "${lotStatusMap[lot.status].label}", không dùng được cho phiếu này`;
	if (options.rejectExpired && lot.is_expired)
		return `Lô ${lot.lot_code} đã hết hạn`;
	return null;
}
