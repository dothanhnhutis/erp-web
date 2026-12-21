import { describe, expect, it } from "vitest";
import {
	allocatedTotal,
	allocationError,
	allocationInputs,
	allocationRows,
	autoAllocate,
	draftsFrom,
	mergeOpenDocs,
	type OpenDoc,
	type SavedAllocation,
	sameDrafts,
	toggleDoc,
} from "./allocations";

const doc = (
	id: string,
	outstanding: string,
	due: string | null = null,
	kind: OpenDoc["kind"] = "INVOICE",
): OpenDoc => ({
	id,
	invoice_number: `SI-${id}`,
	kind,
	series: null,
	number: kind === "OPENING" ? null : id,
	invoice_date: "2026-11-01",
	due_date: due,
	outstanding_amount: outstanding,
});

const a = doc("a", "100.5", "2026-12-20");
const b = doc("b", "300", "2026-12-01", "OPENING");
const c = doc("c", "50");

describe("phân bổ phiếu thu", () => {
	it("tự phân bổ thu chứng từ đến hạn trước, chưa có hạn sau cùng", () => {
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

	it("chọn chứng từ điền số nhỏ hơn giữa còn nợ và còn phân bổ được", () => {
		const first = toggleDoc({}, b, true, "320");
		expect(first).toEqual({ b: "300" });
		const second = toggleDoc(first, a, true, "320");
		expect(second).toEqual({ b: "300", a: "20" });
		expect(toggleDoc(second, c, true, "320")).toMatchObject({ c: "" });
		expect(toggleDoc(second, b, false, "320")).toEqual({ a: "20" });
		expect(toggleDoc({}, a, true, undefined)).toEqual({ a: "100.5" });
	});

	it("báo lỗi từng chứng từ rồi mới tới tổng", () => {
		const check = (drafts: Record<string, string>, available?: string) =>
			allocationError(allocationRows([a, b, c], drafts), drafts, available);
		expect(check({ a: "100.5" }, "100.5")).toBeNull();
		expect(check({ a: "100.51" }, "500")).toContain("SI-a: Vượt số còn nợ");
		expect(check({ a: "" }, "500")).toContain("Nhập số tiền");
		expect(check({ a: "0" }, "500")).toContain("lớn hơn 0");
		expect(check({ a: "1.005" }, "500")).toContain("2 chữ số thập phân");
		expect(check({ a: "100", b: "300" }, "399.99")).toContain("Tổng phân bổ");
		expect(check({ a: "100", b: "300" })).toBeNull();
	});

	it("giữ chứng từ đã phân bổ dù hết nợ, bỏ chứng từ bị loại trừ", () => {
		const allocation: SavedAllocation = {
			invoice: {
				id: "d",
				invoice_number: "SI-d",
				kind: "INVOICE",
				series: "1C26TAA",
				number: "d",
				invoice_date: "2026-10-01",
				due_date: "2026-11-01",
			},
			amount: "70.0",
			invoice_outstanding: "0",
		};
		expect(mergeOpenDocs([a, b], [allocation]).map((i) => i.id)).toEqual([
			"d",
			"b",
			"a",
		]);
		expect(mergeOpenDocs([a, b], [], ["b"]).map((i) => i.id)).toEqual(["a"]);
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
