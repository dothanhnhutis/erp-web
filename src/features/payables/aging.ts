import type { PayableAmounts } from "#/api/payable-api";
import { dec } from "#/lib/decimal";

export const agingBuckets = [
	{ key: "not_due", label: "Chưa đến hạn", overdue: false },
	{ key: "overdue_1_30", label: "Quá 1–30 ngày", overdue: true },
	{ key: "overdue_31_60", label: "31–60 ngày", overdue: true },
	{ key: "overdue_61_90", label: "61–90 ngày", overdue: true },
	{ key: "overdue_over_90", label: "Trên 90 ngày", overdue: true },
	{ key: "no_due_date", label: "Không hạn", overdue: false },
] as const satisfies readonly {
	key: keyof PayableAmounts;
	label: string;
	overdue: boolean;
}[];

export const overdueTotal = (amounts: PayableAmounts) =>
	dec.sum(agingBuckets.filter((b) => b.overdue).map((b) => amounts[b.key]));
