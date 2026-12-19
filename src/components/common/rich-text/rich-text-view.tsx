import { DOMSerializer } from "prosemirror-model";
import { useEffect, useMemo, useRef } from "react";
import { cn } from "#/lib/utils";
import { parseRichText, richTextSchema } from "./schema";

export function RichTextView({
	value,
	className,
	empty = "Chưa có nội dung.",
}: {
	value: unknown;
	className?: string;
	empty?: string;
}) {
	const ref = useRef<HTMLDivElement>(null);
	const doc = useMemo(() => parseRichText(value), [value]);

	useEffect(() => {
		const el = ref.current;
		if (!el) return;
		el.replaceChildren();
		if (doc)
			el.appendChild(
				DOMSerializer.fromSchema(richTextSchema).serializeFragment(doc.content),
			);
	}, [doc]);

	if (!doc)
		return (
			<p className={cn("text-sm text-muted-foreground", className)}>
				{value ? "Không đọc được nội dung đã lưu." : empty}
			</p>
		);
	return <div ref={ref} className={cn("rich-text", className)} />;
}
