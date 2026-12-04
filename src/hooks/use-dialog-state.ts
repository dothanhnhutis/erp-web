import React from "react";

/**
 * Trạng thái dialog tạo / sửa dùng chung cho trang danh sách.
 * - `target`: bản ghi đang sửa (`null` = tạo mới); giữ nguyên lúc dialog đang đóng
 *   để tiêu đề không nháy trong animation đóng.
 * - `key`: đổi mỗi lần mở → form trong dialog khởi tạo lại với giá trị mới.
 */
export function useDialogState<T>() {
	const [state, setState] = React.useState<{
		open: boolean;
		target: T | null;
		key: number;
	}>({ open: false, target: null, key: 0 });

	// Callback ổn định (dùng được trong deps của useMemo, vd cột bảng)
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
