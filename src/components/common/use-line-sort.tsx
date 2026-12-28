import {
	type QueryKey,
	useMutation,
	useQueryClient,
} from "@tanstack/react-query";
import { useCallback } from "react";
import { toast } from "#/components/ui/toast";
import { getErrorMessage } from "#/lib/form-errors";
import { moveItem, reorderLines } from "#/lib/reorder";
import { useDragSort } from "./drag-sort";
import { dropMark, MoveControls } from "./move-controls";

type Line = { id: string; line_no: number };
type Doc = { id: string; lines: Line[] };

export function useLineSort<D extends Doc>({
	doc,
	queryKey,
	api,
	enabled,
}: {
	doc: D;
	queryKey: QueryKey;
	api: {
		reorderLines: (id: string, lineIds: string[]) => Promise<{ data: D }>;
	};
	enabled: boolean;
}) {
	const queryClient = useQueryClient();
	const { id, lines } = doc;
	const count = lines.length;
	const canSort = enabled && count > 1;

	const { mutate, isPending } = useMutation({
		mutationFn: (lineIds: string[]) => api.reorderLines(id, lineIds),
		onMutate: async (lineIds) => {
			await queryClient.cancelQueries({ queryKey, exact: true });
			const before = queryClient.getQueryData<D>(queryKey);
			if (before)
				queryClient.setQueryData(queryKey, reorderLines(before, lineIds));
			return before;
		},
		onSuccess: ({ data }) => {
			queryClient.setQueryData(queryKey, data);
		},
		onError: (error, _lineIds, before) => {
			toast.add({
				type: "error",
				title: getErrorMessage(error, "Không lưu được thứ tự dòng"),
			});
			if (before) queryClient.setQueryData(queryKey, before);
			return queryClient.invalidateQueries({ queryKey });
		},
	});

	const move = useCallback(
		(from: number, to: number) => {
			if (isPending) return;
			mutate(
				moveItem(
					lines.map((line) => line.id),
					from,
					to,
				),
			);
		},
		[lines, mutate, isPending],
	);
	const { handleProps, itemProps, state } = useDragSort(move);

	const lineNo = useCallback(
		(index: number, no: number) =>
			canSort ? (
				<div className="flex items-center gap-1 tabular-nums">
					<MoveControls
						handle={handleProps(index)}
						no={no}
						index={index}
						count={count}
						onMove={move}
						className="flex-col"
					/>
					{no}
				</div>
			) : (
				no
			),
		[canSort, count, move, handleProps],
	);

	return {
		canSort,
		lineNo,
		rowProps: canSort
			? (index: number) => ({
					...itemProps(index),
					className: dropMark(state(index)),
				})
			: undefined,
	};
}

export function SortHint() {
	return (
		<span className="block pointer-coarse:hidden">
			Kéo tay nắm ở đầu dòng để đổi thứ tự.
		</span>
	);
}
