import { formatMoney } from "#/lib/format";
import { cn } from "#/lib/utils";

export function SignedMoney({ value }: { value: string }) {
	const n = Number(value);
	return (
		<span className={cn(n < 0 && "text-emerald-700 dark:text-emerald-400")}>
			{n > 0 ? "+" : ""}
			{formatMoney(value, "VND")}
		</span>
	);
}
