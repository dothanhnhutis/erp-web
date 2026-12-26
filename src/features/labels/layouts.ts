import type { LabelKind } from "#/api/lot-api";

export type LabelDensity = "lg" | "md" | "sm";

export type LabelLayout = {
	id: string;
	label: string;
	description: string;
	page: { width: number; height: number };
	cols: number;
	rows: number;
	cell: { width: number; height: number };
	offset: { top: number; left: number };
	density: LabelDensity;
};

export const LABEL_LAYOUTS: LabelLayout[] = [
	{
		id: "a4-3x8",
		label: "A4 · 24 nhãn",
		description: "3 cột × 8 hàng, nhãn 70 × 37 mm",
		page: { width: 210, height: 297 },
		cols: 3,
		rows: 8,
		cell: { width: 70, height: 37 },
		offset: { top: 0.5, left: 0 },
		density: "md",
	},
	{
		id: "a4-2x4",
		label: "A4 · 8 nhãn lớn",
		description: "2 cột × 4 hàng, nhãn 105 × 74 mm",
		page: { width: 210, height: 297 },
		cols: 2,
		rows: 4,
		cell: { width: 105, height: 74 },
		offset: { top: 0.5, left: 0 },
		density: "lg",
	},
	{
		id: "a5-2x4",
		label: "A5 · 8 nhãn",
		description: "2 cột × 4 hàng, nhãn 74 × 52,5 mm",
		page: { width: 148, height: 210 },
		cols: 2,
		rows: 4,
		cell: { width: 74, height: 52.5 },
		offset: { top: 0, left: 0 },
		density: "md",
	},
	{
		id: "roll-100x70",
		label: "Máy in nhãn 100 × 70 mm",
		description: "Cuộn nhãn, 1 nhãn mỗi trang",
		page: { width: 100, height: 70 },
		cols: 1,
		rows: 1,
		cell: { width: 100, height: 70 },
		offset: { top: 0, left: 0 },
		density: "lg",
	},
	{
		id: "roll-100x50",
		label: "Máy in nhãn 100 × 50 mm",
		description: "Cuộn nhãn, 1 nhãn mỗi trang",
		page: { width: 100, height: 50 },
		cols: 1,
		rows: 1,
		cell: { width: 100, height: 50 },
		offset: { top: 0, left: 0 },
		density: "md",
	},
	{
		id: "roll-50x30",
		label: "Máy in nhãn 50 × 30 mm",
		description: "Cuộn nhãn nhỏ, chỉ in thông tin chính",
		page: { width: 50, height: 30 },
		cols: 1,
		rows: 1,
		cell: { width: 50, height: 30 },
		offset: { top: 0, left: 0 },
		density: "sm",
	},
];

const DEFAULT_LAYOUT: Record<LabelKind, string> = {
	PACKAGE: "a4-3x8",
	LOT_STATUS: "a4-3x8",
	BIN: "roll-100x50",
};

export const isSheet = (layout: LabelLayout) => layout.cols * layout.rows > 1;

export const layoutById = (id: string | null | undefined) =>
	LABEL_LAYOUTS.find((l) => l.id === id);

const storageKey = (kind: LabelKind) => `label-layout:${kind}`;

export function lastLayout(kind: LabelKind): LabelLayout {
	let saved: string | null = null;
	try {
		saved = localStorage.getItem(storageKey(kind));
	} catch {}
	return layoutById(saved) ?? (layoutById(DEFAULT_LAYOUT[kind]) as LabelLayout);
}

export function rememberLayout(kind: LabelKind, id: string) {
	try {
		localStorage.setItem(storageKey(kind), id);
	} catch {}
}
