import type React from "react";
import { cn } from "#/lib/utils";

export function WarningBox({
	className,
	children,
}: {
	className?: string;
	children: React.ReactNode;
}) {
	return (
		<div
			className={cn(
				"rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200",
				className,
			)}
		>
			{children}
		</div>
	);
}
