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
	it("cùng mã trong 2 giây chỉ nhận một lần", () => {
		const accept = createScanDeduper(2000);
		expect(accept("A", 0)).toBe(true);
		expect(accept("A", 500)).toBe(false);
		expect(accept("A", 1900)).toBe(false);
	});

	it("vẫn chĩa vào nhãn thì cửa sổ kéo dài theo lần đọc gần nhất", () => {
		const accept = createScanDeduper(2000);
		expect(accept("A", 0)).toBe(true);
		expect(accept("A", 1500)).toBe(false);
		expect(accept("A", 3000)).toBe(false);
		// Rời nhãn quá 2 giây rồi quét lại → nhận
		expect(accept("A", 5100)).toBe(true);
	});

	it("mã khác nhận ngay, quay lại mã cũ cũng nhận", () => {
		const accept = createScanDeduper(2000);
		expect(accept("A", 0)).toBe(true);
		expect(accept("B", 100)).toBe(true);
		expect(accept("A", 200)).toBe(true);
	});

	it("mã rỗng không nhận", () => {
		expect(createScanDeduper()("", 0)).toBe(false);
	});
});
