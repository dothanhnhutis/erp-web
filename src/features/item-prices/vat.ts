import { useCallback, useSyncExternalStore } from "react";

const KEY = "erp.price-with-vat";
const listeners = new Set<() => void>();

function read() {
	try {
		return localStorage.getItem(KEY) !== "false";
	} catch {
		return true;
	}
}

function subscribe(listener: () => void) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

export function useWithVat() {
	const withVat = useSyncExternalStore(subscribe, read, () => true);
	const setWithVat = useCallback((next: boolean) => {
		try {
			localStorage.setItem(KEY, String(next));
		} catch {}
		for (const listener of listeners) listener();
	}, []);
	return [withVat, setWithVat] as const;
}

export function withVatPct(amount: string | number, vatPct: string | number) {
	return Number(amount) * (1 + Number(vatPct) / 100);
}
