import React from "react";

export function useDialogState<T>() {
	const [state, setState] = React.useState<{
		open: boolean;
		target: T | null;
		key: number;
	}>({ open: false, target: null, key: 0 });

	const actions = React.useMemo(
		() => ({
			openCreate: () =>
				setState((s) => ({ open: true, target: null, key: s.key + 1 })),
			openEdit: (target: T) =>
				setState((s) => ({ open: true, target, key: s.key + 1 })),
			onOpenChange: (open: boolean) => setState((s) => ({ ...s, open })),
		}),
		[],
	);

	return { ...state, ...actions };
}
