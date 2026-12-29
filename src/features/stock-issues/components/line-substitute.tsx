import { ReplaceIcon } from "lucide-react";
import type { StockIssueLine } from "#/api/stock-issue-api";
import { Button } from "#/components/ui/button";
import { formatDateTime, formatNumber, userName } from "#/lib/format";
import { filledQty } from "../substitute";

export function LineSubstituteNote({
	line,
	isDraft,
	canAllow,
	onAllow,
}: {
	line: StockIssueLine;
	isDraft: boolean;
	canAllow: boolean;
	onAllow: () => void;
}) {
	const { substitute } = line;
	if (!substitute) return null;
	return (
		<div className="mt-1 max-w-72 space-y-1 text-xs whitespace-normal">
			<div className="wrap-break-word text-amber-700 dark:text-amber-400">
				Thay cho {formatNumber(filledQty(line))} {substitute.for_uom_code}{" "}
				<span className="font-medium">{substitute.for_item_name}</span>
			</div>
			<div className="wrap-break-word text-muted-foreground">
				Lý do: {substitute.reason}
			</div>
			{substitute.allowed_by && substitute.allowed_at ? (
				<div className="text-muted-foreground">
					Cho dùng: {userName(substitute.allowed_by)} ·{" "}
					{formatDateTime(substitute.allowed_at)}
				</div>
			) : (
				isDraft &&
				(canAllow ? (
					<Button variant="outline" size="sm" onClick={onAllow}>
						<ReplaceIcon />
						Cho dùng thay thế
					</Button>
				) : (
					<div className="text-destructive">
						Chờ người duyệt công thức cho dùng
					</div>
				))
			)}
		</div>
	);
}
