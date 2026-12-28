import { ArrowDownIcon, ArrowUpIcon } from "lucide-react";
import { Button } from "#/components/ui/button";
import { cn } from "#/lib/utils";
import { DragHandle } from "./drag-handle";
import type { useDragSort } from "./drag-sort";

export function MoveControls({
	handle,
	no,
	index,
	count,
	onMove,
	className,
}: {
	handle: ReturnType<ReturnType<typeof useDragSort>["handleProps"]>;
	no: number;
	index: number;
	count: number;
	onMove: (from: number, to: number) => void;
	className?: string;
}) {
	return (
		<>
			<DragHandle
				{...handle}
				label={`Kéo dòng ${no}`}
				className="pointer-coarse:hidden"
			/>
			<div className={cn("hidden pointer-coarse:flex", className)}>
				<Button
					type="button"
					variant="ghost"
					size="icon-sm"
					aria-label={`Đưa dòng ${no} lên`}
					disabled={index === 0}
					onClick={() => onMove(index, index - 1)}
				>
					<ArrowUpIcon />
				</Button>
				<Button
					type="button"
					variant="ghost"
					size="icon-sm"
					aria-label={`Đưa dòng ${no} xuống`}
					disabled={index === count - 1}
					onClick={() => onMove(index, index + 1)}
				>
					<ArrowDownIcon />
				</Button>
			</div>
		</>
	);
}

export const dropMark = ({
	dragging,
	target,
	above,
}: ReturnType<ReturnType<typeof useDragSort>["state"]>) =>
	cn(
		dragging && "opacity-40",
		target &&
			(above ? "border-t-2 border-t-primary" : "border-b-2 border-b-primary"),
	);
