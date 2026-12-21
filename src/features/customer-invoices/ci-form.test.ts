import { describe, expect, it } from "vitest";
import type {
	CustomerInvoice,
	CustomerInvoiceDetail,
} from "#/api/customer-invoice-api";
import {
	addDays,
	createInput,
	type HeaderValues,
	headerPatch,
	ORDER_CURRENCY,
	postBlockedReason,
	suggestedDueDate,
	toHeaderValues,
} from "./ci-form";

const values = (over: Partial<HeaderValues> = {}): HeaderValues => ({
	series: "",
	number: "",
	invoice_date: "2026-12-21",
	due_date: "",
	currency: "VND",
	exchange_rate: "",
	amount: "",
	notes: "",
	...over,
});

const doc = (over: Partial<CustomerInvoice> = {}) =>
	({
		id: "x",
		kind: "INVOICE",
		series: null,
		number: null,
		invoice_date: "2026-12-21",
		due_date: null,
		currency: "VND",
		exchange_rate: "1",
		subtotal: "0",
		notes: null,
		...over,
	}) as CustomerInvoice;

describe("hạn thanh toán gợi ý", () => {
	it("cộng số ngày nợ của khách, qua tháng qua năm", () => {
		expect(addDays("2026-12-21", 30)).toBe("2027-01-20");
		expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
		expect(suggestedDueDate("2026-12-01", 0)).toBe("2026-12-01");
		expect(suggestedDueDate("2026-12-01", null)).toBeNull();
		expect(suggestedDueDate("", 30)).toBeNull();
	});
});

describe("dữ liệu tạo chứng từ", () => {
	it("hoá đơn bán theo tiền đơn bán thì không gửi loại tiền", () => {
		expect(
			createInput(
				"INVOICE",
				"c",
				values({ currency: ORDER_CURRENCY, series: " 1C26TAA ", notes: " " }),
			),
		).toEqual({
			kind: "INVOICE",
			customer_id: "c",
			series: undefined,
			number: undefined,
			invoice_date: "2026-12-21",
			due_date: undefined,
			notes: undefined,
		});
	});

	it("số dư đầu kỳ USD gửi tỉ giá, số tiền và số hoá đơn gốc", () => {
		expect(
			createInput(
				"OPENING",
				"c",
				values({
					series: "AA/25",
					number: " 0001 ",
					due_date: "2027-01-15",
					currency: "USD",
					exchange_rate: "25400,5",
					amount: "1200,50",
				}),
			),
		).toMatchObject({
			kind: "OPENING",
			series: "AA/25",
			number: "0001",
			due_date: "2027-01-15",
			currency: "USD",
			exchange_rate: "25400.5",
			amount: "1200.50",
		});
	});

	it("điều chỉnh giảm không gửi loại tiền", () => {
		const input = createInput("CREDIT_NOTE", "c", values({ currency: "USD" }));
		expect(input).not.toHaveProperty("currency");
		expect(input).not.toHaveProperty("amount");
	});
});

describe("sửa thông tin chứng từ nháp", () => {
	it("chỉ gửi trường đổi, xoá số hoá đơn thì xoá luôn ký hiệu", () => {
		const opening = doc({
			kind: "OPENING",
			series: "AA",
			number: "12",
			subtotal: "500.00",
			due_date: "2027-01-01",
		});
		expect(headerPatch(toHeaderValues(opening), opening)).toEqual({});
		expect(
			headerPatch(
				{
					...toHeaderValues(opening),
					number: " ",
					amount: "750",
					due_date: "",
				},
				opening,
			),
		).toEqual({ number: "", series: "", amount: "750", due_date: null });
	});

	it("đổi sang USD gửi kèm tỉ giá; điều chỉnh giảm bỏ qua tiền tệ", () => {
		const invoice = doc();
		expect(
			headerPatch(
				{ ...toHeaderValues(invoice), currency: "USD", exchange_rate: "25000" },
				invoice,
			),
		).toEqual({ currency: "USD", exchange_rate: "25000" });
		const usd = doc({ currency: "USD", exchange_rate: "25000.000000" });
		expect(headerPatch(toHeaderValues(usd), usd)).toEqual({});
		const credit = doc({ kind: "CREDIT_NOTE" });
		expect(
			headerPatch({ ...toHeaderValues(credit), currency: "USD" }, credit),
		).toEqual({});
	});
});

describe("điều kiện ghi sổ", () => {
	const line = {} as CustomerInvoiceDetail["lines"][number];
	it("hoá đơn và điều chỉnh giảm cần số hoá đơn, dòng và tổng dương", () => {
		const check = (over: Partial<CustomerInvoiceDetail>) =>
			postBlockedReason({
				kind: "INVOICE",
				number: "0001",
				lines: [line],
				total_amount: "10",
				...over,
			});
		expect(check({})).toBeUndefined();
		expect(check({ number: null })).toContain("số hoá đơn");
		expect(check({ kind: "CREDIT_NOTE", lines: [] })).toContain("dòng");
		expect(check({ total_amount: "0.00" })).toContain("lớn hơn 0");
	});

	it("số dư đầu kỳ chỉ cần số tiền dương", () => {
		expect(
			postBlockedReason({
				kind: "OPENING",
				number: null,
				lines: [],
				total_amount: "5",
			}),
		).toBeUndefined();
		expect(
			postBlockedReason({
				kind: "OPENING",
				number: null,
				lines: [],
				total_amount: "0",
			}),
		).toContain("Số tiền");
	});
});
