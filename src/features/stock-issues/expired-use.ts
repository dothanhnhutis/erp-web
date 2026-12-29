import type { LotOption } from "#/features/lots/components/lot-combobox";
import { todayVN } from "#/lib/format";

export function needsExpiredUse(
	lot: Pick<LotOption, "status" | "is_expired" | "retest_date">,
	today = todayVN(),
) {
	if (lot.status === "RETEST") return true;
	if (lot.status !== "RELEASED") return false;
	return lot.is_expired || (!!lot.retest_date && lot.retest_date <= today);
}
