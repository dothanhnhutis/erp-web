import { Button } from "#/components/ui/button";
import { formatDateTime } from "#/lib/format";
import { WarningBox } from "./warning-box";

export function OutdatedNotice({
	updatedAt,
	onLoadLatest,
}: {
	updatedAt: string;
	onLoadLatest: () => void;
}) {
	return (
		<WarningBox className="flex flex-wrap items-center justify-between gap-3">
			<div role="alert" className="min-w-0 flex-1">
				<p className="font-medium">
					Phiếu đã có bản mới lúc {formatDateTime(updatedAt)}
				</p>
				<p>
					Phần bạn đang sửa vẫn còn trên màn hình nhưng chưa lưu được. Tải bản
					mới để xem rồi sửa lại.
				</p>
			</div>
			<Button
				type="button"
				variant="outline"
				size="sm"
				onClick={() => {
					if (window.confirm("Bỏ phần đang sửa và tải bản mới?"))
						onLoadLatest();
				}}
			>
				Bỏ phần đang sửa, tải bản mới
			</Button>
		</WarningBox>
	);
}
