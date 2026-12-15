import { useEffect, useSyncExternalStore } from "react";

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

export function useSetDocCrumb(value: string | undefined) {
	useEffect(() => {
		set(value);
		return () => set(undefined);
	}, [value]);
}

export function useDocCrumb() {
	return useSyncExternalStore(subscribe, () => current);
}
