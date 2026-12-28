import type React from "react";
import { useCallback, useState } from "react";

export function useDragSort(onMove: (from: number, to: number) => void) {
	const [armed, setArmed] = useState<number | null>(null);
	const [from, setFrom] = useState<number | null>(null);
	const [over, setOver] = useState<number | null>(null);

	const reset = () => {
		setArmed(null);
		setFrom(null);
		setOver(null);
	};

	const handleProps = useCallback(
		(index: number) => ({
			onPointerDown: () => setArmed(index),
			onPointerUp: () => setArmed(null),
		}),
		[],
	);

	const itemProps = (index: number) => ({
		draggable: armed === index,
		onDragStart: (e: React.DragEvent) => {
			e.stopPropagation();
			setFrom(index);
			e.dataTransfer.effectAllowed = "move";
			e.dataTransfer.setData("text/plain", String(index));
		},
		onDragOver: (e: React.DragEvent) => {
			if (from === null) return;
			e.preventDefault();
			e.stopPropagation();
			e.dataTransfer.dropEffect = "move";
			if (over !== index) setOver(index);
		},
		onDrop: (e: React.DragEvent) => {
			if (from === null) return;
			e.preventDefault();
			e.stopPropagation();
			if (from !== index) onMove(from, index);
			reset();
		},
		onDragEnd: (e: React.DragEvent) => {
			e.stopPropagation();
			reset();
		},
	});

	const state = (index: number) => ({
		dragging: from === index,
		target: from !== null && over === index && from !== index,
		above: from !== null && over === index && from > index,
	});

	return { handleProps, itemProps, state };
}
