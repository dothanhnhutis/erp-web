import { describe, expect, it } from "vitest";
import type { InvoiceXmlCheck, XmlLine } from "#/api/vendor-invoice-api";
import { mappedQty, xmlIssueText, xmlUnitPrice } from "./xml-check";

const xmlLine = (over: Partial<XmlLine> = {}): XmlLine => ({
	line_no: 1,
	kind: "GOODS",
	code: null,
	name: "Silica",
	uom: "Kg",
	qty: "144",
	unit_price: "250000",
	amount: "36000000",
	vat_rate_pct: "8",
	...over,
});

const line = (line_no: number, qty: string) => ({
	id: `l${line_no}`,
	line_no,
	qty,
	uom_code: "KG",
	uom_name: "Kilôgam",
});

const check = (over: Partial<InvoiceXmlCheck> = {}): InvoiceXmlCheck => ({
	blocked: false,
	seller_name: null,
	seller_tax_code: null,
	series: null,
	number: "1",
	invoice_date: null,
	currency: "VND",
	subtotal: null,
	tax_amount: null,
	total_amount: "1",
	lines: [xmlLine()],
	suggestions: [],
	issues: [],
	...over,
});

const plain = (text: string | undefined) => text?.replace(/\u00a0/g, " ");

describe("xmlUnitPrice", () => {
	it("cùng đơn vị thì lấy đơn giá của XML", () => {
		expect(xmlUnitPrice(line(1, "100"), xmlLine(), "100")).toEqual({
			price: "250000",
			converted: false,
		});
	});

	it("khác đơn vị thì chia thành tiền cho tổng số lượng", () => {
		const bag = xmlLine({
			uom: "Bao",
			qty: "4",
			unit_price: "500000",
			amount: "2000000",
		});
		const lines = [line(1, "80"), line(2, "20"), line(3, "5")];
		const total = mappedQty(lines, { l1: "1", l2: "1", l3: "keep" }, "1");
		expect(total).toBe("100");
		expect(xmlUnitPrice(lines[0], bag, total)).toEqual({
			price: "20000",
			converted: true,
		});
	});

	it("không có giá lẫn thành tiền thì báo không dùng được", () => {
		expect(
			xmlUnitPrice(
				line(1, "144"),
				xmlLine({ unit_price: null, amount: null }),
				"144",
			),
		).toBeNull();
	});
});

describe("xmlIssueText", () => {
	const issue = {
		blocking: false,
		line_no: 1,
		invoice: "1",
		xml: "250000",
	};

	it("ghi rõ số trên hoá đơn và trên XML", () => {
		expect(
			plain(
				xmlIssueText(
					{ ...issue, code: "LINE_PRICE" },
					check(),
					[line(1, "144")],
					"VND",
				),
			),
		).toBe("Dòng 1: đơn giá hoá đơn 1 ₫, XML 250.000 ₫");
		expect(
			plain(
				xmlIssueText(
					{ ...issue, code: "SERIES", invoice: null, xml: "1C26TAA" },
					check(),
					[],
					"VND",
				),
			),
		).toBe("Ký hiệu: hoá đơn chưa nhập, XML 1C26TAA");
	});

	it("số lượng nhiều lô ghi đủ các dòng đã cộng", () => {
		const lines = [line(1, "100"), line(2, "40")];
		expect(
			xmlIssueText(
				{ ...issue, code: "LINE_QTY", invoice: "140", xml: "144" },
				check({
					suggestions: lines.map((l) => ({ line_id: l.id, xml_line_no: 1 })),
				}),
				lines,
				"VND",
			),
		).toBe("Dòng 1 + 2: số lượng hoá đơn 140, XML 144");
	});

	it("dòng XML thừa hiện tên và số lượng", () => {
		expect(
			xmlIssueText(
				{ ...issue, code: "XML_LINE_UNMATCHED", invoice: null, xml: null },
				check(),
				[],
				"VND",
			),
		).toBe("XML có “Silica” (144 Kg) chưa rõ ứng với dòng nào của hoá đơn");
	});
});
