export function nextCoaName(
	current: string,
	autoFilled: string,
	suggested: string,
): string | null {
	const typedByUser = current !== "" && current !== autoFilled;
	return typedByUser || current === suggested ? null : suggested;
}
