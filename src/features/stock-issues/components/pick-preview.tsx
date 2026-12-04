import type { PickSuggestion } from "#/api/stock-api";
import { StatusBadge } from "#/components/common/status-badge";
import { binPath } from "#/features/stock-docs/components/line-cells";
import { lotStatusMap } from "#/features/stock-docs/constants";
import { formatNumber } from "#/lib/format";
import { formatPartialDate } from "#/lib/partial-date";

/** Kết quả "Gợi ý lô" (FEFO) cho một dòng: các lô / vị trí sẽ được xuất + phần thiếu */
export function PickPreview({ suggestion }: { suggestion: PickSuggestion }) {
	if (suggestion.error)
		return (
			<div className="rounded-xl border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">
				{suggestion.error}
			</div>
		);
	const base = suggestion.item?.base_uom_code ?? "";
	const short = Number(suggestion.short_qty_base ?? 0);

	return (
		<div className="space-y-2 rounded-xl border p-3">
			<div className="text-sm font-medium">
				Gợi ý xuất theo FEFO
				{suggestion.picks.length > 1 && (
					<span className="font-normal text-muted-foreground">
						{" "}
						· dòng sẽ được tách thành {suggestion.picks.length} dòng
					</span>
				)}
			</div>
			{suggestion.picks.length === 0 ? (
				<p className="text-sm text-muted-foreground">
					Không có lô nào xuất được.
				</p>
			) : (
				<ul className="divide-y text-sm">
					{suggestion.picks.map((p) => (
						<li
							key={`${p.lot.id}:${p.bin.id}`}
							className="flex items-center justify-between gap-3 py-1.5"
						>
							<span className="min-w-0">
								<span className="flex flex-wrap items-center gap-2">
									<span className="font-mono">{p.lot.lot_code}</span>
									<StatusBadge status={p.lot.status} map={lotStatusMap} />
								</span>
								<span className="block text-xs text-muted-foreground">
									{binPath(p.bin)} · HSD {formatPartialDate(p.lot.expiry_date)}
								</span>
							</span>
							<span className="shrink-0 text-right tabular-nums">
								{formatNumber(p.qty)} {p.uom_code}
								<span className="block text-xs text-muted-foreground">
									còn {formatNumber(p.available_qty_base)} {base}
								</span>
							</span>
						</li>
					))}
				</ul>
			)}
			{short > 0 && (
				<p className="text-sm text-destructive">
					Thiếu {formatNumber(suggestion.short_qty_base)} {base} — không đủ tồn
					xuất được cho lượng yêu cầu.
				</p>
			)}
			<p className="text-xs text-muted-foreground">
				Chỉ xem trước; hệ thống chọn lại lô lúc thêm dòng theo tồn tại thời điểm
				đó.
			</p>
		</div>
	);
}
