import { useQuery } from "@tanstack/react-query";
import globalServices from "#/api/global";
import { StatusBadge } from "#/components/common/status-badge";
import { WarningBox } from "#/components/common/warning-box";
import { Button } from "#/components/ui/button";
import type { LotOption } from "#/features/lots/components/lot-combobox";
import { lotKeys } from "#/features/lots/queries";
import { lotStatusMap } from "#/features/stock-docs/constants";
import { getErrorMessage } from "#/lib/form-errors";
import { formatNumber } from "#/lib/format";
import { formatPartialDate } from "#/lib/partial-date";
import { needsExpiredUse } from "../expired-use";

export function ExpiredLots({
	itemId,
	locationId,
	onPick,
}: {
	itemId: string;
	locationId?: string;
	onPick: (lot: LotOption) => void;
}) {
	const query = useQuery({
		queryKey: [...lotKeys.all, "expired-use", { itemId, locationId }],
		queryFn: async () =>
			(
				await globalServices.lot.list({
					item_id: itemId,
					location_id: locationId,
					has_stock: true,
					page_size: 100,
				})
			).data.items.filter((lot) => needsExpiredUse(lot)),
	});

	if (query.isError)
		return (
			<p className="text-sm text-destructive">
				{getErrorMessage(query.error, "Không tải được các lô hết hạn")}
			</p>
		);
	if (!query.data?.length) return null;

	return (
		<WarningBox className="space-y-2">
			<p className="font-medium">Còn lô hết hạn hoặc chờ đánh giá lại</p>
			<ul className="divide-y divide-amber-300 dark:divide-amber-800">
				{query.data.map((lot) => (
					<li
						key={lot.id}
						className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 py-2"
					>
						<span className="min-w-0">
							<span className="flex flex-wrap items-center gap-2">
								<span className="font-mono break-all">{lot.lot_code}</span>
								<StatusBadge status={lot.status} map={lotStatusMap} />
							</span>
							<span className="block text-xs">
								HSD {formatPartialDate(lot.expiry_date)}
								{lot.is_expired && " (hết hạn)"} · tồn{" "}
								{formatNumber(lot.qty_base)} {lot.item.base_uom_code}
							</span>
						</span>
						<Button
							type="button"
							variant="outline"
							size="sm"
							onClick={() => onPick(lot)}
						>
							Dùng lô này
						</Button>
					</li>
				))}
			</ul>
			<p className="text-xs">
				Hệ thống không tự chọn các lô này. Thêm dòng rồi, người được phép phải
				bấm “Cho dùng lô hết hạn” kèm lý do thì phiếu mới ghi sổ được.
			</p>
		</WarningBox>
	);
}
