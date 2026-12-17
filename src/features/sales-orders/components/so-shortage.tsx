import type { UseQueryResult } from "@tanstack/react-query";
import type { SalesOrderDetail, SoAvailability } from "#/api/sales-order-api";
import { LoadError } from "#/components/common/load-error";
import { WarningBox } from "#/components/common/warning-box";
import { Skeleton } from "#/components/ui/skeleton";
import { formatNumber } from "#/lib/format";
import { shortLines } from "../delivery";

export function SoShortage({
	so,
	availability,
	showEnough,
}: {
	so: SalesOrderDetail;
	availability: UseQueryResult<SoAvailability[]>;
	showEnough?: boolean;
}) {
	if (availability.isPending)
		return showEnough ? <Skeleton className="h-12 w-full rounded-2xl" /> : null;
	if (!availability.data)
		return (
			<LoadError
				error={availability.error}
				fallback="Không kiểm tra được hàng có sẵn"
				onRetry={() => availability.refetch()}
			/>
		);
	const short = shortLines(so.lines, availability.data);
	if (short.length === 0)
		return showEnough ? (
			<p className="text-sm text-muted-foreground">
				Kho đang có đủ hàng cho phần còn phải giao.
			</p>
		) : null;
	return (
		<WarningBox>
			<p className="font-medium">
				Chưa đủ hàng giao được cho {short.length} dòng
			</p>
			<ul className="mt-1 space-y-0.5">
				{short.map(({ line, available_qty_base, short_qty_base }) => (
					<li key={line.id}>
						Dòng {line.line_no} · {line.item.code}: có sẵn{" "}
						{formatNumber(available_qty_base)}, thiếu{" "}
						<span className="font-medium">{formatNumber(short_qty_base)}</span>{" "}
						{line.item.base_uom_code}
					</li>
				))}
			</ul>
			<p className="mt-1 text-xs">
				Chỉ tính lô đã duyệt, còn hạn, ở vị trí bảo quản và chưa bị giữ. Vẫn xác
				nhận đơn được; xác nhận đơn không giữ hàng.
			</p>
		</WarningBox>
	);
}
