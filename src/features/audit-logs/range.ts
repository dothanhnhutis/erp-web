import { todayVN } from "#/lib/format";

const DAY_MS = 86_400_000;
const YEAR_DAYS = 364;

export function yearRange(today = todayVN()) {
	const from = new Date(Date.parse(today) - YEAR_DAYS * DAY_MS);
	return { from: from.toISOString().slice(0, 10), to: today };
}
