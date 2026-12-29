import { Link } from "@tanstack/react-router";
import type { OrderMaterial } from "#/api/production-order-api";
import { usePermission } from "#/features/auth/permissions";
import { formatDateTime, formatNumber, userName } from "#/lib/format";

export function SubstituteNotes({
	material,
	detailed = false,
}: {
	material: OrderMaterial;
	detailed?: boolean;
}) {
	const canViewIssue = usePermission("STOCK_ISSUE_VIEW");
	if (material.substitutes.length === 0) return null;
	return (
		<ul className="mt-1 max-w-96 space-y-1.5 text-xs whitespace-normal">
			{material.substitutes.map((s) => (
				<li key={s.issue_line_id} className="wrap-break-word">
					<div className="text-amber-700 dark:text-amber-400">
						{formatNumber(s.for_qty_base)} {material.item.base_uom_code} thay
						bằng {formatNumber(s.qty_base)} {s.item.base_uom_code}{" "}
						<span className="font-medium">{s.item.name}</span>
					</div>
					{detailed && (
						<div className="text-muted-foreground">
							<span className="font-mono">{s.item.code}</span> · lô{" "}
							<Link
								to="/lots/$lotId"
								params={{ lotId: s.lot_id }}
								className="font-mono hover:underline"
							>
								{s.lot_code}
							</Link>{" "}
							· phiếu{" "}
							{canViewIssue ? (
								<Link
									to="/stock-issues/$issueId"
									params={{ issueId: s.issue_id }}
									className="font-mono hover:underline"
								>
									{s.issue_number}
								</Link>
							) : (
								<span className="font-mono">{s.issue_number}</span>
							)}
							<div>Lý do: {s.reason}</div>
							{s.allowed_by && s.allowed_at && (
								<div>
									Cho dùng: {userName(s.allowed_by)} ·{" "}
									{formatDateTime(s.allowed_at)}
								</div>
							)}
						</div>
					)}
				</li>
			))}
		</ul>
	);
}
