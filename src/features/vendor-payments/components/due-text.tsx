import { formatDate, todayVN } from "#/lib/format";
import { cn } from "#/lib/utils";

const DAY_MS = 86_400_000;

export const daysLate = (due: string, today = todayVN()) =>
	Math.round((Date.parse(today) - Date.parse(due)) / DAY_MS);

export function DueText({
	due,
	asOf,
	className,
}: {
	due: string | null;
	asOf?: string;
	className?: string;
}) {
	if (!due)
		return (
			<span className={cn("text-muted-foreground", className)}>Không hạn</span>
		);
	const late = daysLate(due, asOf);
	return (
		<span className={cn(late > 0 && "text-destructive", className)}>
			{formatDate(due)}
			{late > 0 && ` · quá ${late} ngày`}
			{late === 0 && " · hôm nay"}
		</span>
	);
}
