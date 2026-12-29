import type { ReactNode } from "react";
import { cn } from "#/lib/utils";

export const WRAP_SELECT =
	"w-full whitespace-normal data-[size=default]:h-auto data-[size=default]:min-h-8 data-[size=default]:py-1.5 *:data-[slot=select-value]:line-clamp-none";

export function CodeName({
	name,
	code,
	note,
	oneLine,
	className,
}: {
	name: ReactNode;
	code?: string | null;
	note?: ReactNode;
	oneLine?: boolean;
	className?: string;
}) {
	return (
		<span
			className={cn(
				"block min-w-0 text-left whitespace-normal wrap-break-word",
				className,
			)}
		>
			<span className={cn("block", oneLine && "md:truncate")}>{name}</span>
			{(code || note) && (
				<span className="block text-xs font-normal text-muted-foreground">
					{code && <span className="font-mono">{code}</span>}
					{code && note ? " · " : null}
					{note}
				</span>
			)}
		</span>
	);
}

export function CodeNameBox(props: Parameters<typeof CodeName>[0]) {
	return (
		<div className="min-h-8 rounded-2xl bg-input/30 px-2.5 py-1.5 text-base md:text-sm">
			<CodeName {...props} />
		</div>
	);
}

export function PartySummary({
	name,
	code,
	children,
}: {
	name: ReactNode;
	code?: string | null;
	children?: ReactNode;
}) {
	return (
		<>
			<div className="font-medium wrap-break-word text-foreground">{name}</div>
			<div>
				{code && <span className="font-mono">{code}</span>}
				{code && children ? " · " : null}
				{children}
			</div>
		</>
	);
}
