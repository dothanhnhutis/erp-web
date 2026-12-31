import type {
	InvoiceXmlCheck,
	VendorInvoiceLine,
	XmlIssue,
	XmlLine,
} from "#/api/vendor-invoice-api";
import { dec } from "#/lib/decimal";
import { formatDate, formatNumber, formatPrice } from "#/lib/format";

const uomKey = (text: string | null) =>
	(text ?? "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

export const pickableXmlLines = (check: InvoiceXmlCheck) =>
	check.lines.filter((l) => l.kind === "GOODS" || l.kind === "PROMOTION");

export const xmlLineName = (line: XmlLine) =>
	line.name ?? line.code ?? `Dòng ${line.line_no}`;

type PricedLine = Pick<
	VendorInvoiceLine,
	"id" | "line_no" | "qty" | "uom_code" | "uom_name"
>;

export function xmlUnitPrice(
	line: PricedLine,
	xml: XmlLine,
	mappedQty: string,
): { price: string; converted: boolean } | null {
	const uom = uomKey(xml.uom);
	const sameUom =
		!!uom && [line.uom_code, line.uom_name].some((u) => uomKey(u) === uom);
	const sameQty = xml.qty !== null && dec.cmp(xml.qty, mappedQty) === 0;
	if (sameUom || sameQty)
		return xml.unit_price === null
			? null
			: { price: xml.unit_price, converted: false };
	const amount =
		xml.amount ??
		(xml.unit_price !== null && xml.qty !== null
			? dec.mul(xml.unit_price, xml.qty)
			: null);
	if (amount === null || dec.sign(mappedQty) <= 0) return null;
	return { price: dec.div(amount, mappedQty, 4), converted: true };
}

export function mappedQty(
	lines: PricedLine[],
	picked: Record<string, string>,
	xmlLineNo: string,
) {
	return dec.sum(
		lines.filter((l) => picked[l.id] === xmlLineNo).map((l) => l.qty),
	);
}

export function xmlIssueText(
	issue: XmlIssue,
	check: InvoiceXmlCheck,
	lines: PricedLine[],
	currency: string,
) {
	const { invoice, xml } = issue;
	const pair = (format: (value: string | null) => string) =>
		`hoá đơn ${format(invoice)}, XML ${format(xml)}`;
	const text = (value: string | null) => value ?? "chưa nhập";
	const price = (value: string | null) => formatPrice(value, currency);
	const line = `Dòng ${issue.line_no}`;
	switch (issue.code) {
		case "SELLER_TAX_CODE":
			return `Mã số thuế người bán: nhà cung cấp ${invoice}, XML ${xml}`;
		case "SERIES":
			return `Ký hiệu: ${pair(text)}`;
		case "NUMBER":
			return `Số hoá đơn: ${pair(text)}`;
		case "INVOICE_DATE":
			return `Ngày hoá đơn: ${pair(formatDate)}`;
		case "CURRENCY":
			return `Loại tiền: ${pair(text)}`;
		case "LINE_PRICE":
			return `${line}: đơn giá ${pair(price)}`;
		case "LINE_VAT":
			return `${line}: VAT ${pair((v) => `${formatNumber(v)}%`)}`;
		case "LINE_QTY":
			return `${sharedLines(issue.line_no, check, lines)}: số lượng ${pair(formatNumber)}`;
		case "LINE_UNMATCHED":
			return `${line}: chưa rõ ứng với dòng nào trong XML`;
		case "XML_LINE_UNMATCHED": {
			const source = check.lines.find((l) => l.line_no === issue.line_no);
			if (!source) return `XML có dòng ${issue.line_no} chưa có trong hoá đơn`;
			const qty = source.qty
				? ` (${[formatNumber(source.qty), source.uom].filter(Boolean).join(" ")})`
				: "";
			return `XML có “${xmlLineName(source)}”${qty} chưa rõ ứng với dòng nào của hoá đơn`;
		}
		case "TOTAL":
			return `Tổng tiền: ${pair(price)}`;
	}
}

function sharedLines(
	lineNo: number | null,
	check: InvoiceXmlCheck,
	lines: PricedLine[],
) {
	const first = lines.find((l) => l.line_no === lineNo);
	const xmlNo = check.suggestions.find(
		(s) => s.line_id === first?.id,
	)?.xml_line_no;
	const shared = lines.filter((l) =>
		check.suggestions.some(
			(s) => s.line_id === l.id && s.xml_line_no === xmlNo,
		),
	);
	return shared.length > 1
		? `Dòng ${shared.map((l) => l.line_no).join(" + ")}`
		: `Dòng ${lineNo}`;
}
