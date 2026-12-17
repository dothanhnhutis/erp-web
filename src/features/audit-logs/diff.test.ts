import { describe, expect, it } from "vitest";
import { fieldChanges, formatAuditValue } from "./diff";

describe("fieldChanges", () => {
	it("ghép giá trị cũ và mới, trường kỹ thuật xuống cuối", () => {
		expect(
			fieldChanges({
				action: "UPDATE",
				old_data: { updated_at: "a", phone: null, name: "X" },
				new_data: { updated_at: "b", phone: "09", name: "Y" },
			}),
		).toEqual([
			{ field: "name", before: "X", after: "Y" },
			{ field: "phone", before: null, after: "09" },
			{ field: "updated_at", before: "a", after: "b" },
		]);
	});

	it("thêm và xoá thì bỏ các trường trống, sửa thì giữ", () => {
		expect(
			fieldChanges({
				action: "INSERT",
				old_data: null,
				new_data: { code: "A", notes: null },
			}),
		).toEqual([{ field: "code", before: null, after: "A" }]);
		expect(
			fieldChanges({
				action: "DELETE",
				old_data: { code: "A", notes: null },
				new_data: null,
			}),
		).toEqual([{ field: "code", before: "A", after: null }]);
		expect(
			fieldChanges({
				action: "UPDATE",
				old_data: { notes: "x" },
				new_data: { notes: null },
			}),
		).toHaveLength(1);
	});

	it("tên trường trùng thuộc tính có sẵn của object không gây lẫn", () => {
		expect(
			fieldChanges({
				action: "UPDATE",
				old_data: {},
				new_data: { constructor: "x" },
			}),
		).toEqual([{ field: "constructor", before: null, after: "x" }]);
	});
});

describe("formatAuditValue", () => {
	it("hiện giá trị dễ đọc", () => {
		expect(formatAuditValue(null)).toBe("—");
		expect(formatAuditValue("")).toBe("(chuỗi rỗng)");
		expect(formatAuditValue(true)).toBe("Có");
		expect(formatAuditValue(false)).toBe("Không");
		expect(formatAuditValue(12.5)).toBe("12.5");
		expect(formatAuditValue("2026-12-17 ghi chú")).toBe("2026-12-17 ghi chú");
		expect(formatAuditValue("2026-12-17")).toBe("17/12/2026");
		expect(formatAuditValue("2026-12-17T01:30:05.123+00:00")).not.toContain(
			"T01",
		);
		expect(formatAuditValue(["a"])).toBe('[\n  "a"\n]');
	});
});
