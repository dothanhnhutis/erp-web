import { describe, expect, it } from "vitest";
import type { Label, LotStatusLabel } from "#/api/lot-api";
import { LABEL_LAYOUTS, layoutById } from "./layouts";
import { separatorLines, stockLabelSpec, stockLabelView } from "./stock-label";

const PT = 0.3528;

const lot: LotStatusLabel = {
	lot_code: "ICHPKG-231226-0006",
	item_code: "ICHRM-0047",
	item_name: "PURASAL S",
	status: "RELEASED",
	status_at: null,
	status_by: null,
	vendor_lot_code: "7500637285",
	market_lot_code: null,
	qty_base: "125",
	base_uom_code: "KG",
	manufacturer: "Purac",
	mfg_date: "2026-07-27",
	expiry_date: "2028-07-26",
	source_number: "OB2612-0001",
	received_at: "2026-12-24T03:00:00.000Z",
};

const base = { print_id: "", target_id: "x", is_reprint: false };

const lotLabel: Label = { ...base, barcode: lot.lot_code, lot_status: lot };

const packageLabel: Label = {
	...base,
	barcode: "ICHPKG-231226-0006-002",
	package: {
		...lot,
		lot_status: "RELEASED",
		package_code: "ICHPKG-231226-0006-002",
		package_index: 2,
		package_total: 5,
		qty_base: "25",
	},
};

const layout = (id: string) => {
	const found = layoutById(id);
	if (!found) throw new Error(id);
	return found;
};

describe("stockLabelView", () => {
	it("nhãn lô và nhãn thùng chỉ khác ô góc và số lượng", () => {
		const a = stockLabelView(lotLabel);
		const b = stockLabelView(packageLabel);
		expect(a).toMatchObject({ tag: "NHÃN LÔ", qty: "125 KG" });
		expect(b).toMatchObject({ tag: "THÙNG 2/5", qty: "25 KG" });
		expect({ ...a, tag: "", qty: "" }).toEqual({ ...b, tag: "", qty: "" });
	});

	it("nhãn vị trí không dùng mẫu chung", () => {
		expect(stockLabelView({ ...base, barcode: "K1/NL/A01" })).toBeNull();
	});
});

describe("khổ giấy", () => {
	it.each(LABEL_LAYOUTS)("$id: các ô nằm gọn trong trang", (l) => {
		expect(l.offset.left + l.cols * l.cell.width).toBeLessThanOrEqual(
			l.page.width,
		);
		expect(l.offset.top + l.rows * l.cell.height).toBeLessThanOrEqual(
			l.page.height,
		);
	});

	it.each(LABEL_LAYOUTS)("$id: nội dung nhãn vừa chiều cao ô", (l) => {
		const s = stockLabelSpec(l);
		const title = 2 * s.font.title * 1.15 * PT;
		const bodyRows = { short: 3, normal: 4, full: 6 }[s.detail];
		const text = (bodyRows * s.font.body + s.font.lot) * 1.2 * PT;
		expect(text).toBeLessThanOrEqual(s.qr);
		expect(
			2 * s.padY + title + 2 * s.gap + s.qr + s.barcode,
		).toBeLessThanOrEqual(l.cell.height);
	});
});

describe("separatorLines", () => {
	it("trang đầy chỉ có đường giữa các ô", () => {
		const l = layout("a4-3x8");
		const lines = separatorLines(l, Array(24).fill({}));
		expect(lines.filter((x) => x.direction === "vertical")).toHaveLength(16);
		expect(lines.filter((x) => x.direction === "horizontal")).toHaveLength(21);
	});

	it("ô trống không có nhãn bên cạnh thì không kẻ", () => {
		const l = layout("a5-2x4");
		const lines = separatorLines(l, [null, null, null, {}]);
		expect(lines.map((x) => x.key)).toEqual(["h1", "v2", "h3"]);
	});

	it("cuộn nhãn không có đường phân cách", () => {
		expect(separatorLines(layout("roll-100x70"), [{}])).toEqual([]);
	});
});
