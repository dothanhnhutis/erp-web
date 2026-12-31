import { useCallback, useEffect, useRef, useState } from "react";
import { parseScanRows, type ScanRow } from "./scan-rows";

const keyOf = (issueId: string) => `erp.issue-scan-rows.${issueId}`;

function read(issueId: string) {
	try {
		return parseScanRows(localStorage.getItem(keyOf(issueId)));
	} catch {
		return [];
	}
}

function write(issueId: string, rows: readonly ScanRow[]) {
	try {
		if (rows.length > 0)
			localStorage.setItem(keyOf(issueId), JSON.stringify(rows));
		else localStorage.removeItem(keyOf(issueId));
	} catch {}
}

export type ScanRowStore = {
	rows: readonly ScanRow[];
	latest: () => readonly ScanRow[];
	update: (change: (rows: readonly ScanRow[]) => readonly ScanRow[]) => void;
};

const NONE: readonly ScanRow[] = [];

export function useScanRows(issueId: string, isDraft: boolean): ScanRowStore {
	const [rows, setRows] = useState<readonly ScanRow[]>(() => read(issueId));
	const current = useRef(rows);

	const show = useCallback((next: readonly ScanRow[]) => {
		current.current = next;
		setRows(next);
	}, []);

	useEffect(() => {
		if (!isDraft) write(issueId, []);
		show(isDraft ? read(issueId) : []);
		const onStorage = (e: StorageEvent) => {
			if (e.key === keyOf(issueId)) show(read(issueId));
		};
		window.addEventListener("storage", onStorage);
		return () => window.removeEventListener("storage", onStorage);
	}, [issueId, isDraft, show]);

	const latest = useCallback(() => current.current, []);
	const update = useCallback(
		(change: (rows: readonly ScanRow[]) => readonly ScanRow[]) => {
			const next = change(current.current);
			write(issueId, next);
			show(next);
		},
		[issueId, show],
	);

	return { rows: isDraft ? rows : NONE, latest, update };
}
