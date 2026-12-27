import { GripVerticalIcon } from "lucide-react";
import type { useDragSort } from "./drag-sort";

type HandleProps = ReturnType<ReturnType<typeof useDragSort>["handleProps"]>;

export function DragHandle({
	label,
	...props
}: HandleProps & { label: string }) {
	return (
		<span
			{...props}
			role="img"
			aria-label={label}
			title="Giữ để kéo lên / xuống"
			className="flex size-6 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground active:cursor-grabbing [&_svg]:size-4"
		>
			<GripVerticalIcon />
		</span>
	);
}
