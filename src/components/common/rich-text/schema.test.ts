import { describe, expect, it } from "vitest";
import { parseRichText, richTextSchema, richTextValue } from "./schema";

const doc = {
	type: "doc",
	content: [
		{
			type: "heading",
			attrs: { level: 2 },
			content: [{ type: "text", text: "Bước 1" }],
		},
		{
			type: "bullet_list",
			content: [
				{
					type: "list_item",
					content: [
						{
							type: "paragraph",
							content: [
								{ type: "text", text: "Khuấy ", marks: [{ type: "strong" }] },
								{
									type: "text",
									text: "15 phút",
									marks: [{ type: "underline" }],
								},
							],
						},
					],
				},
			],
		},
	],
};

describe("rich text", () => {
	it("đọc lại đúng nội dung đã lưu", () => {
		const node = parseRichText(doc);
		expect(node).not.toBeNull();
		expect(node && richTextValue(node)).toEqual(doc);
	});

	it("nội dung lỗi hoặc rỗng", () => {
		expect(parseRichText(null)).toBeNull();
		expect(
			parseRichText({ type: "doc", content: [{ type: "image" }] }),
		).toBeNull();
		const empty = richTextSchema.node("doc", null, [
			richTextSchema.node("paragraph"),
		]);
		expect(richTextValue(empty)).toBeNull();
	});
});
