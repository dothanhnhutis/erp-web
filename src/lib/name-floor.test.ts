import { describe, expect, it } from "vitest";
import { nameFloor } from "./name-floor";

describe("nameFloor", () => {
	it("giữ cột vừa đủ cho tên ngắn", () => {
		expect(nameFloor("Nước")).toEqual({ "--name-floor": "4ch" });
	});

	it("không bắt cột rộng hơn mức sàn khi tên dài", () => {
		expect(nameFloor("a".repeat(71))).toEqual({ "--name-floor": "26ch" });
	});

	it("dùng mức sàn khi tên không phải chuỗi", () => {
		expect(nameFloor(null)).toEqual({ "--name-floor": "26ch" });
	});
});
