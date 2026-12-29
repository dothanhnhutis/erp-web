import { describe, expect, it } from "vitest";
import { createScanDeduper, normalizeScanCode } from "./dedupe";

describe("normalizeScanCode", () => {
	it("bỏ khoảng trắng / ký tự điều khiển, viết hoa", () => {
		expect(normalizeScanCode("  lot2612-0001-003\r\n")).toBe(
			"LOT2612-0001-003",
		);
		expect(normalizeScanCode("\u0002kho1/a/k01\u0003")).toBe("KHO1/A/K01");
		expect(normalizeScanCode("   ")).toBe("");
	});
});

describe("createScanDeduper", () => {
	it("mã còn trong khung hình thì chỉ nhận một lần, kể cả sau lúc tra mã lâu", () => {
		const accept = createScanDeduper(2000);
		expect(accept(["A"], 0)).toBe("A");
		expect(accept(["A"], 1500)).toBeUndefined();
		expect(accept(["A"], 9000)).toBeUndefined();
	});

	it("rung tay mất mã chốc lát thì không nhận lại, đưa ra hẳn rồi quét lại thì nhận", () => {
		const accept = createScanDeduper(2000);
		expect(accept(["A"], 0)).toBe("A");
		for (const at of [150, 300, 450, 600, 750])
			expect(accept([], at)).toBeUndefined();
		expect(accept(["A"], 900)).toBeUndefined();
		expect(accept([], 1050)).toBeUndefined();
		expect(accept([], 2950)).toBeUndefined();
		expect(accept(["A"], 3100)).toBe("A");
	});

	it("hai mã cùng khung hình: nhận lần lượt rồi thôi", () => {
		const accept = createScanDeduper(2000);
		expect(accept(["A", "B"], 0)).toBe("A");
		expect(accept(["A", "B"], 600)).toBe("B");
		for (const at of [1200, 1350, 5000, 5150])
			expect(accept(["A", "B"], at)).toBeUndefined();
	});

	it("chuyển sang mã khác rồi quay lại mã cũ thì nhận ngay", () => {
		const accept = createScanDeduper(2000);
		expect(accept(["A"], 0)).toBe("A");
		expect(accept(["B"], 150)).toBe("B");
		for (const at of [300, 450, 600]) expect(accept(["B"], at)).toBeUndefined();
		expect(accept(["A"], 750)).toBe("A");
	});

	it("đang tra mã trước thì để dành mã mới", () => {
		const accept = createScanDeduper(2000);
		expect(accept(["A"], 0, false)).toBeUndefined();
		expect(accept(["A"], 150)).toBe("A");
	});

	it("mã rỗng không nhận", () => {
		expect(createScanDeduper()([""], 0)).toBeUndefined();
	});
});
