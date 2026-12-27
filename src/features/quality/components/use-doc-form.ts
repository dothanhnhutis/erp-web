import type { AnyFormApi } from "@tanstack/react-form";
import { useStore } from "@tanstack/react-form";
import { useBlocker } from "@tanstack/react-router";
import { useEffect } from "react";

export function useDirtyGuard(
	form: AnyFormApi,
	onDirtyChange?: (dirty: boolean) => void,
) {
	const isDirty = useStore(form.store, (s) => s.isDirty);
	useEffect(() => onDirtyChange?.(isDirty), [isDirty, onDirtyChange]);
	useBlocker({
		shouldBlockFn: () =>
			form.state.isDirty &&
			!form.state.isSubmitting &&
			!window.confirm("Có thay đổi chưa lưu. Rời trang?"),
		enableBeforeUnload: () => form.state.isDirty,
	});
	return isDirty;
}
