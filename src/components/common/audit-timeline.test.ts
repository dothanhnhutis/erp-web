import { describe, expect, it } from "vitest";
import type { DocumentAction, DocumentEvent } from "#/api/types";
import { documentEvents, lastRejectReason } from "./audit-timeline";

const user = { id: "u1", username: "lan", email: "lan@example.test" };

function event(
	id: number,
	action: DocumentAction,
	reason: string | null = null,
): DocumentEvent {
	return {
		id: String(id),
		action,
		reason,
		created_by: user,
		created_at: `2026-12-26T0${id}:00:00.000Z`,
	};
}

const labels = {
	SUBMIT: "Gửi duyệt",
	REJECT: "Trả lại",
	APPROVE: "Duyệt",
};

describe("documentEvents", () => {
	it("đánh số thứ tự khi một thao tác lặp lại và giữ lý do từng lần", () => {
		const events = documentEvents(
			[
				event(1, "SUBMIT"),
				event(2, "REJECT", "sai định mức"),
				event(3, "SUBMIT"),
				event(4, "REJECT", "thiếu pha B"),
				event(5, "SUBMIT"),
				event(6, "APPROVE"),
			],
			labels,
		);
		expect(events.map((e) => [e.label, e.note])).toEqual([
			["Gửi duyệt (lần 1)", null],
			["Trả lại (lần 1)", "sai định mức"],
			["Gửi duyệt (lần 2)", null],
			["Trả lại (lần 2)", "thiếu pha B"],
			["Gửi duyệt (lần 3)", null],
			["Duyệt", null],
		]);
	});

	it("không đánh số khi mỗi thao tác chỉ có một lần", () => {
		const events = documentEvents([event(1, "SUBMIT")], labels);
		expect(events[0].label).toBe("Gửi duyệt");
		expect(events[0].by).toEqual(user);
	});
});

describe("lastRejectReason", () => {
	it("lấy lý do trả lại gần nhất, kể cả khi đã gửi duyệt lại", () => {
		expect(
			lastRejectReason([
				event(1, "REJECT", "cũ"),
				event(2, "SUBMIT"),
				event(3, "REJECT", "mới"),
				event(4, "SUBMIT"),
			]),
		).toBe("mới");
		expect(lastRejectReason([event(1, "SUBMIT")])).toBeNull();
	});
});
