import { describe, expect, it } from "vitest";
import { itemName, originalItemName } from "./item-name";

describe("tên hiển thị của hàng hoá", () => {
	it("ưu tiên tên gọi khác, giữ tên gốc để đối chiếu", () => {
		const item = { name: "Orange Oil", alias: "Tinh dầu vỏ cam" };
		expect(itemName(item)).toBe("Tinh dầu vỏ cam");
		expect(originalItemName(item)).toBe("Orange Oil");
	});

	it.each([null, undefined, "", "   ", "Orange Oil"])(
		"dùng tên gốc khi tên gọi khác là %j",
		(alias) => {
			const item = { name: "Orange Oil", alias };
			expect(itemName(item)).toBe("Orange Oil");
			expect(originalItemName(item)).toBeNull();
		},
	);
});
