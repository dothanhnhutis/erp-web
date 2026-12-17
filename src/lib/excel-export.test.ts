import { describe, expect, it } from "vitest";
import { fileNameFrom } from "./excel-export";

describe("fileNameFrom", () => {
	it("đọc tên file từ Content-Disposition", () => {
		expect(
			fileNameFrom('attachment; filename="ton-kho_20261217.xlsx"', "x.xlsx"),
		).toBe("ton-kho_20261217.xlsx");
		expect(
			fileNameFrom(
				"attachment; filename=\"a.xlsx\"; filename*=UTF-8''t%E1%BB%93n.xlsx",
				"x.xlsx",
			),
		).toBe("tồn.xlsx");
	});

	it("thiếu hoặc hỏng thì dùng tên dự phòng", () => {
		expect(fileNameFrom(null, "x.xlsx")).toBe("x.xlsx");
		expect(fileNameFrom("attachment", "x.xlsx")).toBe("x.xlsx");
		expect(fileNameFrom("attachment; filename*=UTF-8''%E1", "x.xlsx")).toBe(
			"x.xlsx",
		);
	});
});
