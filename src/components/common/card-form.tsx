import type React from "react";
import { cn } from "#/lib/utils";

export function CardForm({
	onSubmit,
	className,
	children,
	...props
}: Omit<React.ComponentProps<"form">, "onSubmit"> & {
	onSubmit: () => void;
}) {
	return (
		<form
			{...props}
			className={cn("flex flex-col gap-(--card-spacing)", className)}
			onSubmit={(e) => {
				e.preventDefault();
				e.stopPropagation();
				onSubmit();
			}}
		>
			{children}
		</form>
	);
}
