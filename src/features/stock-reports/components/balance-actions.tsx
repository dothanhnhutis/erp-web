import { Link } from "@tanstack/react-router";
import {
	ArrowRightLeftIcon,
	EllipsisVerticalIcon,
	PackageMinusIcon,
	SlidersHorizontalIcon,
} from "lucide-react";
import type { Balance } from "#/api/stock-api";
import { Button } from "#/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import { usePermission } from "#/features/auth/permissions";
import { sameDecimal } from "#/lib/master-data";

/** Menu tạo phiếu kho cho lô của một dòng tồn (điền sẵn lô) */
export function BalanceActions({ balance }: { balance: Balance }) {
	const canTransfer = usePermission("STOCK_TRANSFER_CREATE");
	const canIssue = usePermission("STOCK_ISSUE_CREATE");
	const canAdjust = usePermission("STOCK_ADJUSTMENT_CREATE");
	const hasStock = !sameDecimal(balance.qty_base, "0");
	const lotId = balance.lot.id;
	if (!((hasStock && (canTransfer || canIssue)) || canAdjust)) return null;

	return (
		// Không để click menu mở trang lô của dòng
		// biome-ignore lint/a11y/noStaticElementInteractions: chỉ chặn nổi bọt click
		// biome-ignore lint/a11y/useKeyWithClickEvents: chỉ chặn nổi bọt click
		<span onClick={(e) => e.stopPropagation()}>
			<DropdownMenu>
				<DropdownMenuTrigger
					render={
						<Button variant="ghost" size="icon-sm" aria-label="Tạo phiếu kho" />
					}
				>
					<EllipsisVerticalIcon />
				</DropdownMenuTrigger>
				<DropdownMenuContent align="end" className="w-auto">
					{hasStock && canTransfer && (
						<DropdownMenuItem
							render={
								<Link to="/stock-transfers/new" search={{ lot_ids: lotId }} />
							}
						>
							<ArrowRightLeftIcon />
							Chuyển kho
						</DropdownMenuItem>
					)}
					{hasStock && canIssue && (
						<DropdownMenuItem
							render={
								<Link to="/stock-issues/new" search={{ lot_id: lotId }} />
							}
						>
							<PackageMinusIcon />
							Xuất kho
						</DropdownMenuItem>
					)}
					{canAdjust && (
						<DropdownMenuItem
							render={
								<Link to="/stock-adjustments/new" search={{ lot_id: lotId }} />
							}
						>
							<SlidersHorizontalIcon />
							Điều chỉnh
						</DropdownMenuItem>
					)}
				</DropdownMenuContent>
			</DropdownMenu>
		</span>
	);
}
