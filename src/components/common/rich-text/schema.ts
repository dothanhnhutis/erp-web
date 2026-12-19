import { type Node, Schema } from "prosemirror-model";
import { marks, nodes } from "prosemirror-schema-basic";
import { addListNodes } from "prosemirror-schema-list";

const base = new Schema({
	nodes: {
		doc: nodes.doc,
		paragraph: nodes.paragraph,
		heading: nodes.heading,
		text: nodes.text,
		hard_break: nodes.hard_break,
	},
	marks: {
		strong: marks.strong,
		em: marks.em,
		underline: {
			parseDOM: [{ tag: "u" }, { style: "text-decoration=underline" }],
			toDOM: () => ["u", 0],
		},
	},
});

export const richTextSchema = new Schema({
	nodes: addListNodes(base.spec.nodes, "paragraph block*", "block"),
	marks: base.spec.marks,
});

export type RichTextDoc = Record<string, unknown>;

export function parseRichText(value: unknown): Node | null {
	if (!value || typeof value !== "object") return null;
	try {
		const doc = richTextSchema.nodeFromJSON(value);
		doc.check();
		return doc;
	} catch {
		return null;
	}
}

export function isEmptyRichText(doc: Node) {
	return (
		doc.childCount === 0 ||
		(doc.childCount === 1 &&
			doc.firstChild?.type === richTextSchema.nodes.paragraph &&
			doc.firstChild.content.size === 0)
	);
}

export function richTextValue(doc: Node): RichTextDoc | null {
	return isEmptyRichText(doc) ? null : (doc.toJSON() as RichTextDoc);
}
