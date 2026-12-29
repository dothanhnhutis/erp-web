import type { ReactNode } from "react";
import { nameFloor } from "#/lib/name-floor";
import { cn } from "#/lib/utils";

export function NameCell({
	name,
	code,
	note,
	className,
}: {
	name: ReactNode;
	code?: string | null;
	note?: ReactNode;
	className?: string;
}) {
	return (
		<div
			style={nameFloor(name)}
			className={cn(
				"min-w-0 whitespace-normal wrap-break-word in-[td]:min-w-(--name-floor)",
				className,
			)}
		>
			<div>{name}</div>
			{(code || note) && (
				<div className="text-xs text-muted-foreground">
					{code && <span className="font-mono">{code}</span>}
					{code && note ? " · " : null}
					{note}
				</div>
			)}
		</div>
	);
}
