import { describe, expect, it } from "vitest";
import type { PaymentAllocation } from "#/api/vendor-payment-api";
import {
	allocatedTotal,
	allocationError,
	allocationInputs,
	allocationRows,
	autoAllocate,
	draftsFrom,
	mergeOpenInvoices,
	type OpenInvoice,
	sameDrafts,
	toggleInvoice,
} from "./allocations";

const invoice = (
	id: string,
	outstanding: string,
	due: string | null = null,
): OpenInvoice => ({
	id,
	invoice_number: `VI-${id}`,
	number: id,
	invoice_date: "2026-11-01",
	due_date: due,
	outstanding_amount: outstanding,
});

const a = invoice("a", "100.5", "2026-12-20");
const b = invoice("b", "300", "2026-12-01");
const c = invoice("c", "50");

describe("phân bổ phiếu chi", () => {
	it("tự phân bổ trả hoá đơn đến hạn trước, chưa có hạn sau cùng", () => {
		expect(autoAllocate([c, a, b], "350.25")).toEqual({
			b: "300",
			a: "50.25",
		});
		expect(autoAllocate([a, b, c], "1000")).toEqual({
			b: "300",
			a: "100.5",
			c: "50",
		});
		expect(autoAllocate([a], "0")).toEqual({});
	});

	it("chọn hoá đơn điền số nhỏ hơn giữa còn nợ và còn phân bổ được", () => {
		const first = toggleInvoice({}, b, true, "320");
		expect(first).toEqual({ b: "300" });
		const second = toggleInvoice(first, a, true, "320");
		expect(second).toEqual({ b: "300", a: "20" });
		expect(toggleInvoice(second, c, true, "320")).toMatchObject({ c: "" });
		expect(toggleInvoice(second, b, false, "320")).toEqual({ a: "20" });
		expect(toggleInvoice({}, a, true, undefined)).toEqual({ a: "100.5" });
	});

	it("báo lỗi từng hoá đơn rồi mới tới tổng", () => {
		const check = (drafts: Record<string, string>, available?: string) =>
			allocationError(allocationRows([a, b, c], drafts), drafts, available);
		expect(check({ a: "100.5" }, "100.5")).toBeNull();
		expect(check({ a: "100.51" }, "500")).toContain("VI-a: Vượt số còn nợ");
		expect(check({ a: "" }, "500")).toContain("Nhập số tiền");
		expect(check({ a: "0" }, "500")).toContain("lớn hơn 0");
		expect(check({ a: "1.005" }, "500")).toContain("2 chữ số thập phân");
		expect(check({ a: "100", b: "300" }, "399.99")).toContain("Tổng phân bổ");
		expect(check({ a: "100", b: "300" })).toBeNull();
	});

	it("giữ hoá đơn đã phân bổ dù không còn trong danh sách còn nợ", () => {
		const allocation: PaymentAllocation = {
			id: "x",
			invoice: {
				id: "d",
				invoice_number: "VI-d",
				number: "d",
				invoice_date: "2026-10-01",
				due_date: "2026-11-01",
			},
			amount: "70.0",
			invoice_total: "70",
			invoice_outstanding: "0",
		};
		expect(mergeOpenInvoices([a, b], [allocation]).map((i) => i.id)).toEqual([
			"d",
			"b",
			"a",
		]);
		const drafts = draftsFrom([allocation]);
		expect(sameDrafts(drafts, { d: "70" })).toBe(true);
		expect(sameDrafts(drafts, {})).toBe(false);
		expect(sameDrafts(drafts, { a: "70" })).toBe(false);
	});

	it("cộng tổng và gửi đúng số, bỏ dòng trống", () => {
		const drafts = { a: "0.1", b: "0.2", c: "" };
		expect(allocatedTotal(drafts)).toBe("0.3");
		expect(allocationInputs(drafts)).toEqual([
			{ invoice_id: "a", amount: "0.1" },
			{ invoice_id: "b", amount: "0.2" },
		]);
	});
});
