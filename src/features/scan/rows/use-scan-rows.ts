import { useCallback, useEffect, useRef, useState } from "react";
import { parseScanRows, type ScanRowBase } from "./rows";

export type ScanRowKind = "issue" | "transfer" | "adjustment";

function read<T extends ScanRowBase>(key: string) {
	try {
		return parseScanRows<T>(localStorage.getItem(key));
	} catch {
		return [];
	}
}

function write(key: string, rows: readonly ScanRowBase[]) {
	try {
		if (rows.length > 0) localStorage.setItem(key, JSON.stringify(rows));
		else localStorage.removeItem(key);
	} catch {}
}

export type ScanRowStore<T extends ScanRowBase> = {
	rows: readonly T[];
	latest: () => readonly T[];
	update: (change: (rows: readonly T[]) => readonly T[]) => void;
};

const NONE: readonly never[] = [];

export function useScanRows<T extends ScanRowBase>(
	kind: ScanRowKind,
	docId: string,
	isDraft: boolean,
): ScanRowStore<T> {
	const key = `erp.${kind}-scan-rows.${docId}`;
	const [rows, setRows] = useState<readonly T[]>(() => read<T>(key));
	const current = useRef(rows);

	const show = useCallback((next: readonly T[]) => {
		current.current = next;
		setRows(next);
	}, []);

	useEffect(() => {
		if (!isDraft) write(key, []);
		show(isDraft ? read<T>(key) : []);
		const onStorage = (e: StorageEvent) => {
			if (e.key === key) show(read<T>(key));
		};
		window.addEventListener("storage", onStorage);
		return () => window.removeEventListener("storage", onStorage);
	}, [key, isDraft, show]);

	const latest = useCallback(() => current.current, []);
	const update = useCallback(
		(change: (rows: readonly T[]) => readonly T[]) => {
			const next = change(current.current);
			write(key, next);
			show(next);
		},
		[key, show],
	);

	return { rows: isDraft ? rows : NONE, latest, update };
}
