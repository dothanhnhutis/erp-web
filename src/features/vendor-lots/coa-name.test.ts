import { describe, expect, it } from "vitest";
import { nextCoaName } from "./coa-name";

describe("nextCoaName", () => {
	it("điền gợi ý khi ô còn trống", () => {
		expect(nextCoaName("", "", "Allantoin USP")).toBe("Allantoin USP");
	});

	it("thay gợi ý cũ khi đổi hàng hoặc nhà cung cấp", () => {
		expect(nextCoaName("Allantoin USP", "Allantoin USP", "Citric Acid")).toBe(
			"Citric Acid",
		);
		expect(nextCoaName("Allantoin USP", "Allantoin USP", "")).toBe("");
	});

	it("giữ nguyên chữ người dùng đã gõ hoặc đã sửa", () => {
		expect(nextCoaName("Allantoin EP", "", "Allantoin USP")).toBeNull();
		expect(
			nextCoaName("Allantoin EP", "Allantoin USP", "Citric Acid"),
		).toBeNull();
	});

	it("không đổi khi ô đã đúng gợi ý", () => {
		expect(nextCoaName("", "", "")).toBeNull();
		expect(nextCoaName("Citric Acid", "", "Citric Acid")).toBeNull();
	});
});
