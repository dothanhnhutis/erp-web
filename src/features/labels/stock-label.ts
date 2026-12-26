import type { Label } from "#/api/lot-api";
import { formatDate, formatNumber } from "#/lib/format";
import { formatPartialDate } from "#/lib/partial-date";
import type { LabelLayout } from "./layouts";

export type StockLabelView = {
	tag: string;
	itemName: string;
	itemCode: string;
	lotCode: string;
	marketLotCode: string | null;
	vendorLotCode: string | null;
	mfg: string;
	expiry: string;
	manufacturer: string | null;
	qty: string;
	source: string;
};

export function stockLabelView(label: Label): StockLabelView | null {
	const data = label.package ?? label.lot_status;
	if (!data) return null;
	return {
		tag: label.package
			? `THÙNG ${label.package.package_index}/${label.package.package_total}`
			: "NHÃN LÔ",
		itemName: data.item_name,
		itemCode: data.item_code,
		lotCode: data.lot_code,
		marketLotCode: data.market_lot_code,
		vendorLotCode: data.vendor_lot_code,
		mfg: formatPartialDate(data.mfg_date),
		expiry: formatPartialDate(data.expiry_date),
		manufacturer: data.manufacturer,
		qty: `${formatNumber(data.qty_base)} ${data.base_uom_code}`,
		source: [data.source_number, formatDate(data.received_at)]
			.filter(Boolean)
			.join(" · "),
	};
}

export type StockLabelSpec = {
	padX: number;
	padY: number;
	gap: number;
	qr: number;
	barcode: number;
	font: { title: number; lot: number; body: number };
	detail: "short" | "normal" | "full";
};

export function stockLabelSpec(layout: LabelLayout): StockLabelSpec {
	const sheet = layout.cols * layout.rows > 1;
	if (layout.density === "lg")
		return {
			padX: sheet ? 6 : 3,
			padY: sheet ? 6 : 3,
			gap: 2,
			qr: 29,
			barcode: 12,
			font: { title: 12, lot: 12, body: 9 },
			detail: "full",
		};
	if (layout.density === "sm")
		return {
			padX: 1.5,
			padY: 1.5,
			gap: 0.8,
			qr: 13,
			barcode: 6,
			font: { title: 6.5, lot: 6.5, body: 5.5 },
			detail: "short",
		};
	if (layout.cell.height <= 40)
		return {
			padX: 4,
			padY: 3.5,
			gap: 1,
			qr: 15,
			barcode: 6,
			font: { title: 7.5, lot: 7.5, body: 6 },
			detail: "normal",
		};
	return {
		padX: sheet ? 4.5 : 3,
		padY: sheet ? 4.5 : 3,
		gap: 1.2,
		qr: 22.5,
		barcode: 8,
		font: { title: 9, lot: 9, body: 7 },
		detail: "full",
	};
}

export type Separator = {
	key: string;
	direction: "vertical" | "horizontal";
	top: number;
	left: number;
	length: number;
};

export function separatorLines(
	layout: LabelLayout,
	cells: readonly unknown[],
): Separator[] {
	const { cols, rows, cell, offset } = layout;
	const lines: Separator[] = [];
	for (let row = 0; row < rows; row++)
		for (let col = 0; col < cols; col++) {
			const i = row * cols + col;
			const top = offset.top + row * cell.height;
			const left = offset.left + col * cell.width;
			if (col + 1 < cols && (cells[i] || cells[i + 1]))
				lines.push({
					key: `v${i}`,
					direction: "vertical",
					top,
					left: left + cell.width,
					length: cell.height,
				});
			if (row + 1 < rows && (cells[i] || cells[i + cols]))
				lines.push({
					key: `h${i}`,
					direction: "horizontal",
					top: top + cell.height,
					left,
					length: cell.width,
				});
		}
	return lines;
}
