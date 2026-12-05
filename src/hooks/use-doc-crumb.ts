import { useEffect, useSyncExternalStore } from "react";

// Tên chứng từ đang mở (vd "MO2612-0001") thay cho chữ "Chi tiết" ở cuối breadcrumb.
// Trang chi tiết đặt qua `PageHeader crumb=...`; header đọc ra. Một giá trị cho cả app.

let current: string | undefined;
const listeners = new Set<() => void>();

const set = (value: string | undefined) => {
	if (value === current) return;
	current = value;
	for (const l of listeners) l();
};

const subscribe = (listener: () => void) => {
	listeners.add(listener);
	return () => listeners.delete(listener);
};

/** Đặt tên chứng từ cho breadcrumb khi trang đang mở; rời trang thì bỏ */
export function useSetDocCrumb(value: string | undefined) {
	useEffect(() => {
		set(value);
		return () => set(undefined);
	}, [value]);
}

export function useDocCrumb() {
	return useSyncExternalStore(subscribe, () => current);
}
