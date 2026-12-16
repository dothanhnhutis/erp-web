import { type AnyFormApi, FormApi } from "@tanstack/react-form";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FetchAPIError, type FetchAPIResponse } from "#/api/api";
import { toast } from "#/components/ui/toast";
import { applyServerErrors, describeFieldError } from "./form-errors";

vi.mock("#/components/ui/toast", () => ({ toast: { add: vi.fn() } }));

const invalid = (errors: Record<string, string[]>) =>
	new FetchAPIError("422", {}, {
		status: 422,
		data: { errors },
	} as FetchAPIResponse);

describe("describeFieldError", () => {
	it("lỗi trong mảng: ghi rõ số dòng, đếm từ 1", () => {
		expect(describeFieldError("lines[0].notes", ["Ghi chú quá dài"])).toBe(
			"Dòng 1: Ghi chú quá dài",
		);
		expect(describeFieldError("phases[2].name", ["Thiếu tên"])).toBe(
			"Pha 3: Thiếu tên",
		);
		expect(describeFieldError("lines[1].new_vendor_lot.notes", ["Sai"])).toBe(
			"Dòng 2: Sai",
		);
		expect(describeFieldError("ids[0]", ["Sai"])).toBe("Mục 1: Sai");
	});

	it("field thường: giữ nguyên", () => {
		expect(describeFieldError("notes", ["A", "B"])).toBe("A, B");
	});
});

describe("applyServerErrors", () => {
	const form = () => {
		const api = new FormApi({ defaultValues: { notes: "" } });
		api.mount();
		api.getFieldInfo("notes");
		return api as unknown as AnyFormApi;
	};

	beforeEach(() => vi.mocked(toast.add).mockClear());

	it("danh sách lỗi rỗng vẫn phải báo cho người dùng", () => {
		applyServerErrors(form(), invalid({}), "Không lưu được");
		expect(toast.add).toHaveBeenCalledWith({
			type: "error",
			title: "Không lưu được",
		});
	});

	it("lỗi ở dòng hiện bằng toast kèm số dòng", () => {
		applyServerErrors(form(), invalid({ "lines[1].notes": ["Quá dài"] }));
		expect(toast.add).toHaveBeenCalledWith({
			type: "error",
			title: "Dòng 2: Quá dài",
		});
	});

	it("lỗi field có trên form gắn vào field, không hiện toast", () => {
		const api = form();
		applyServerErrors(api, invalid({ notes: ["Quá dài"] }));
		expect(api.getFieldMeta("notes")?.errorMap.onSubmit).toBe("Quá dài");
		expect(toast.add).not.toHaveBeenCalled();
	});
});
