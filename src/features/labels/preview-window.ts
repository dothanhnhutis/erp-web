export type PageWindow = { current: number; first: number; last: number };

export function pageWindow(
	position: number,
	viewportPages: number,
	count: number,
): PageWindow {
	const end = Math.max(0, count - 1);
	const clamp = (page: number) => Math.min(end, Math.max(0, page));
	const top = Math.max(0, position);
	return {
		current: clamp(Math.round(top)),
		first: clamp(Math.floor(top) - 1),
		last: clamp(Math.floor(top + viewportPages) + 1),
	};
}
