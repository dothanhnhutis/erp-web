import { GripVerticalIcon } from "lucide-react";
import type { useDragSort } from "#/components/common/drag-sort";
import { cn } from "#/lib/utils";

type HandleProps = ReturnType<ReturnType<typeof useDragSort>["handleProps"]>;

export function DragHandle({
	label,
	className,
	...props
}: HandleProps & { label: string; className?: string }) {
	return (
		<span
			{...props}
			role="img"
			aria-label={label}
			title="Giữ để kéo lên / xuống"
			className={cn(
				"flex size-6 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground active:cursor-grabbing [&_svg]:size-4",
				className,
			)}
		>
			<GripVerticalIcon />
		</span>
	);
}
