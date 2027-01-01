import type {
	LotBinOption,
	LotOption,
} from "#/features/lots/components/lot-combobox";
import type { ScanPrefill } from "#/features/scan/prefill";
import type { ScanFeedback } from "#/features/scan/scanner-dialog";
import { binPath } from "#/features/stock-docs/components/line-cells";
import { dec } from "#/lib/decimal";
import { formatNumber } from "#/lib/format";

export const MAX_SCAN_ROWS = 200;

export type ScanRowBase = {
	id: string;
	lot: LotOption;
	from: LotBinOption | null;
	packages: { code: string; qty_base: string }[];
	qty: string;
	touched: boolean;
	problem?: string;
};

export type ScanBin = { bin: LotBinOption["bin"]; code: string };

export const newRowId = () =>
	`${Date.now()}-${Math.random().toString(36).slice(2)}`;

export const packagesQty = (row: Pick<ScanRowBase, "packages">) =>
	dec.sum(row.packages.map((p) => p.qty_base));

export const packedQty = (row: Pick<ScanRowBase, "packages">, scale: number) =>
	positiveQty(dec.trunc(packagesQty(row), scale));

export const positiveQty = (qty: string) => (dec.sign(qty) > 0 ? qty : "");

export const setRowQty = <T extends ScanRowBase>(
	rows: readonly T[],
	id: string,
	qty: string,
): T[] =>
	rows.map((row) =>
		row.id === id
			? { ...row, qty, touched: qty !== "", problem: undefined }
			: row,
	);

export function notInScanBin(
	scan: ScanPrefill,
	bin: ScanBin | undefined,
): ScanFeedback | undefined {
	if (!bin || scan.from?.bin.id === bin.bin.id) return undefined;
	const places = scan.bins.map((b) => binPath(b.bin)).join(", ");
	return {
		tone: "error",
		title: `Lô không có hàng ở ${bin.code}`,
		text: `Lô ${scan.lot.lot_code} ${places ? `đang ở ${places}` : "không còn tồn ở vị trí dùng được"}. Quét nhãn vị trí khác, hoặc bấm "Bỏ vị trí".`,
	};
}

export function mergeScan<T extends ScanRowBase>(
	rows: readonly T[],
	scan: ScanPrefill,
	options: {
		patch: (rows: readonly T[], id: string, change: Partial<T>) => T[];
		create: (base: ScanRowBase) => T;
		canJoin?: (row: T) => boolean;
	},
	newId: () => string,
): { rows: T[]; feedback: ScanFeedback } {
	const { lot, from } = scan;
	const uom = lot.item.base_uom_code;
	const pkg = scan.packageCode
		? { code: scan.packageCode, qty_base: scan.qty ?? "0" }
		: undefined;
	const same = rows.filter((r) => r.lot.id === lot.id);
	const label = `${lot.item.name} · lô ${lot.lot_code}`;
	const seen = pkg
		? same.find((r) => r.packages.some((p) => p.code === pkg.code))
		: same.find((r) => !from || r.from?.bin.id === from.bin.id);
	const placeable = from && same.find((r) => !r.from);

	if (seen?.from || (seen && !from))
		return {
			rows: [...rows],
			feedback: {
				tone: "warn",
				text: pkg
					? `Thùng ${pkg.code} đã quét rồi, không thêm lần nữa`
					: `Lô ${lot.lot_code} đã có trong bảng, không thêm lần nữa`,
			},
		};

	const target = seen ?? (pkg ? undefined : placeable);
	if (target)
		return {
			rows: options.patch(rows, target.id, { from } as Partial<T>),
			feedback: {
				tone: "ok",
				text: `${label}: lấy ở ${from ? binPath(from.bin) : ""}`,
			},
		};

	const joined =
		pkg &&
		same.find(
			(r) =>
				(!from || r.from?.bin.id === from.bin.id) &&
				(options.canJoin?.(r) ?? true),
		);
	if (pkg && joined) {
		const next = options.patch(rows, joined.id, {
			packages: [...joined.packages, pkg],
		} as Partial<T>);
		const row = next.find((r) => r.id === joined.id) ?? joined;
		return {
			rows: next,
			feedback: {
				tone: "ok",
				text: `${label}: ${row.packages.length} thùng, ${formatNumber(packagesQty(row))} ${uom}`,
			},
		};
	}

	if (rows.length >= MAX_SCAN_ROWS)
		return {
			rows: [...rows],
			feedback: {
				tone: "error",
				title: "Bảng đã đầy",
				text: `Đã có ${MAX_SCAN_ROWS} dòng chờ. Lưu các dòng đã quét rồi quét tiếp.`,
			},
		};

	return {
		rows: [
			...rows,
			options.create({
				id: newId(),
				lot,
				from,
				packages: pkg ? [pkg] : [],
				qty: "",
				touched: false,
			}),
		],
		feedback: {
			tone: "ok",
			text: `${label}: đã thêm dòng${pkg ? ` (thùng ${pkg.code})` : ""}`,
		},
	};
}

export const waitingFor = (missing: (string | false)[]) => {
	const names = missing.filter((x): x is string => !!x);
	return names.length > 0 ? `Chờ nhập ${names.join(", ")}` : undefined;
};

export const lineProblem = (message: string) => {
	const text = message.replace(/^Dòng \d+: /, "");
	return text.charAt(0).toUpperCase() + text.slice(1);
};

export function parseScanRows<T extends ScanRowBase>(raw: string | null): T[] {
	if (!raw) return [];
	try {
		const parsed: unknown = JSON.parse(raw);
		if (!Array.isArray(parsed)) return [];
		return parsed.filter(
			(r): r is T =>
				typeof r?.id === "string" &&
				typeof r.qty === "string" &&
				typeof r.lot?.id === "string" &&
				typeof r.lot.item?.id === "string" &&
				Array.isArray(r.packages),
		);
	} catch {
		return [];
	}
}
