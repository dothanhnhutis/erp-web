import { describe, expect, it } from "vitest";
import { formatPrice } from "./format";
import { priceGapWarning } from "./price-gap";

const po = { label: "giá đơn mua", price: "10000" };
const gr = { label: "giá phiếu nhập", price: "10500" };

describe("priceGapWarning", () => {
	it("không cảnh báo khi trống, sai định dạng hoặc bằng giá", () => {
		expect(priceGapWarning("", [po], "VND")).toBeUndefined();
		expect(priceGapWarning("abc", [po], "VND")).toBeUndefined();
		expect(priceGapWarning("10000.00", [po], "VND")).toBeUndefined();
		expect(
			priceGapWarning("5", [{ label: "giá đơn mua", price: null }], "VND"),
		).toBeUndefined();
	});

	it("nêu chiều lệch, phần trăm và giá gốc", () => {
		const shown = formatPrice("10000", "VND");
		expect(priceGapWarning("10500", [po], "VND")).toBe(
			`Cao hơn giá đơn mua 5% (${shown}).`,
		);
		expect(priceGapWarning("9000", [po], "VND")).toBe(
			`Thấp hơn giá đơn mua 10% (${shown}).`,
		);
	});

	it("chỉ nêu giá bị lệch khi có nhiều giá để so", () => {
		expect(priceGapWarning("10500", [po, gr], "VND")).toBe(
			priceGapWarning("10500", [po], "VND"),
		);
		expect(priceGapWarning("11000", [po, gr], "VND")).toContain(
			"giá phiếu nhập",
		);
	});

	it("giá gốc bằng 0 và lệch rất nhỏ", () => {
		expect(
			priceGapWarning("1", [{ label: "giá đơn mua", price: "0" }], "VND"),
		).toBe(`Cao hơn giá đơn mua (${formatPrice("0", "VND")}).`);
		expect(priceGapWarning("10000.1", [po], "VND")).toContain("dưới 0,01%");
	});
});
