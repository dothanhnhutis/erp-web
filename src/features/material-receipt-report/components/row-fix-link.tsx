import { Link } from "@tanstack/react-router";
import type { MaterialReceiptRow } from "#/api/material-receipt-report-api";
import { usePermission } from "#/features/auth/permissions";
import { fixTarget, rowIssueLabels, rowIssues } from "../issues";

const linkClass = "text-xs font-medium underline underline-offset-4";

export function RowFixLink({ row }: { row: MaterialReceiptRow }) {
	const canViewLots = usePermission("STOCK_VIEW");
	const issues = rowIssues(row);
	if (issues.length === 0)
		return <span className="text-muted-foreground">—</span>;
	const target = fixTarget(row, canViewLots);
	const stop = (e: React.MouseEvent) => e.stopPropagation();
	return (
		<div className="space-y-1">
			<ul className="text-xs text-amber-700 dark:text-amber-400">
				{issues.map((issue) => (
					<li key={issue}>{rowIssueLabels[issue]}</li>
				))}
			</ul>
			{target.kind === "vendor-lot" ? (
				<Link
					to="/vendor-lots/$vendorLotId"
					params={{ vendorLotId: target.id }}
					className={linkClass}
					onClick={stop}
				>
					Mở lô NCC
				</Link>
			) : target.kind === "lot" ? (
				<Link
					to="/lots/$lotId"
					params={{ lotId: target.id }}
					className={linkClass}
					onClick={stop}
				>
					Mở lô hàng
				</Link>
			) : (
				<Link
					to="/goods-receipts/$grId"
					params={{ grId: target.id }}
					className={linkClass}
					onClick={stop}
				>
					Mở phiếu nhập
				</Link>
			)}
		</div>
	);
}
