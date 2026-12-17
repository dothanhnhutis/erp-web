import type { MaterialReceiptRow } from "#/api/material-receipt-report-api";

export const ROW_ISSUES = [
	"VENDOR_LOT",
	"COA_NAME",
	"MANUFACTURER",
	"EXPIRY",
	"QC",
] as const;
export type RowIssue = (typeof ROW_ISSUES)[number];

export const rowIssueLabels: Record<RowIssue, string> = {
	VENDOR_LOT: "Chưa khai báo lô NCC",
	COA_NAME: "Chưa có tên trên COA",
	MANUFACTURER: "Thiếu nhà sản xuất",
	EXPIRY: "Thiếu hạn dùng",
	QC: "Chưa có kết quả QC",
};

export function rowIssues(row: MaterialReceiptRow): RowIssue[] {
	const issues: RowIssue[] = [];
	if (!row.vendor_lot_id) issues.push("VENDOR_LOT");
	else {
		if (row.name_source !== "COA") issues.push("COA_NAME");
		if (!row.manufacturer) issues.push("MANUFACTURER");
		if (!row.expiry_date) issues.push("EXPIRY");
	}
	if (!row.qc_result) issues.push("QC");
	return issues;
}

export function summarizeIssues(rows: readonly MaterialReceiptRow[]) {
	const counts = new Map<RowIssue, number>();
	let rowCount = 0;
	for (const row of rows) {
		const issues = rowIssues(row);
		if (issues.length > 0) rowCount++;
		for (const issue of issues) counts.set(issue, (counts.get(issue) ?? 0) + 1);
	}
	return {
		rowCount,
		items: ROW_ISSUES.flatMap((issue) => {
			const count = counts.get(issue);
			return count ? [{ issue, count }] : [];
		}),
	};
}

export type FixTarget =
	| { kind: "vendor-lot"; id: string }
	| { kind: "lot"; id: string }
	| { kind: "receipt"; id: string };

export function fixTarget(
	row: MaterialReceiptRow,
	canViewLots: boolean,
): FixTarget {
	if (canViewLots) {
		const onlyQc = rowIssues(row).every((i) => i === "QC");
		if (row.vendor_lot_id && !onlyQc)
			return { kind: "vendor-lot", id: row.vendor_lot_id };
		if (row.lot) return { kind: "lot", id: row.lot.id };
	}
	return { kind: "receipt", id: row.receipt.id };
}
