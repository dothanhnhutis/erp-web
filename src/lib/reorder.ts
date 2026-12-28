type Line = { id: string; line_no: number };

export function moveItem<T>(items: T[], from: number, to: number): T[] {
	const item = items[from];
	if (item === undefined) return items;
	const next = items.filter((_, i) => i !== from);
	next.splice(to, 0, item);
	return next;
}

export function reorderLines<L extends Line, D extends { lines: L[] }>(
	doc: D,
	lineIds: string[],
): D {
	const byId = new Map(doc.lines.map((line) => [line.id, line]));
	return {
		...doc,
		lines: lineIds.flatMap((id, i) => {
			const line = byId.get(id);
			return line ? [{ ...line, line_no: i + 1 }] : [];
		}),
	};
}
