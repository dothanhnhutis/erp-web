import { describe, expect, it } from "vitest";
import { docSyncAction } from "./doc-revision";

const base = {
	baseRevision: 3,
	latestRevision: 4,
	isDirty: true,
	isSubmitting: false,
	baseValues: { notes: "a" },
	latestValues: { notes: "a" },
};

describe("docSyncAction", () => {
	it("cùng bản hoặc đang lưu thì giữ nguyên", () => {
		expect(docSyncAction({ ...base, latestRevision: 3 })).toBe("none");
		expect(docSyncAction({ ...base, latestRevision: 2 })).toBe("none");
		expect(docSyncAction({ ...base, latestRevision: undefined })).toBe("none");
		expect(docSyncAction({ ...base, isSubmitting: true })).toBe("none");
	});

	it("chưa sửa gì thì lấy luôn bản mới", () => {
		expect(
			docSyncAction({
				...base,
				isDirty: false,
				latestValues: { notes: "b" },
			}),
		).toBe("reset");
	});

	it("đang sửa mà bản mới chỉ đổi phần khác thì giữ phần đang sửa", () => {
		expect(docSyncAction(base)).toBe("adopt");
	});

	it("đang sửa mà cùng phần bị người khác đổi thì báo", () => {
		expect(docSyncAction({ ...base, latestValues: { notes: "b" } })).toBe(
			"conflict",
		);
	});
});
