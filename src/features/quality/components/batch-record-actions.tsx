import { useQuery } from "@tanstack/react-query";
import type { BatchRecordDetail } from "#/api/quality-api";
import { usePermission } from "#/features/auth/permissions";
import { authQueryOptions } from "#/features/auth/queries";
import { useBatchRecordMutations } from "../hooks";
import { BatchRecordSheet } from "./batch-record-sheet";
import { PrintSheetButton } from "./quality-sheet";
import { docStage, ReviewActions } from "./review-actions";

function submitBlocked(r: BatchRecordDetail) {
	if (r.order.status !== "COMPLETED")
		return "Hoàn thành lệnh sản xuất trước khi gửi duyệt";
	if (r.steps_total === 0) return "Hồ sơ chưa có bước nào";
	if (r.steps_checked < r.steps_total)
		return `Còn ${r.steps_total - r.steps_checked} bước chưa ghi hoặc chưa có người kiểm`;
	return undefined;
}

export function BatchRecordActions({
	record,
	dirty,
}: {
	record: BatchRecordDetail;
	dirty: boolean;
}) {
	const { data: me } = useQuery(authQueryOptions);
	const canWrite = usePermission("PRODUCTION_ORDER_UPDATE");
	const canApprove = usePermission("LOT_QC");
	const { submit, approve, reject } = useBatchRecordMutations(record.id);
	const tookPart = record.steps.some((s) =>
		[s.done, s.checked].some((x) => x && x.by.id === me?.id),
	);
	return (
		<>
			<PrintSheetButton>
				<BatchRecordSheet record={record} />
			</PrintSheetButton>
			<ReviewActions
				doc={record}
				label={`hồ sơ ${record.record_number}`}
				stage={docStage(record.status)}
				canWrite={canWrite}
				canApprove={canApprove}
				dirty={dirty}
				submitBlocked={submitBlocked(record)}
				approveBlocked={
					tookPart
						? "Người duyệt phải là người không làm và không kiểm bước nào"
						: undefined
				}
				approveNote={
					record.steps_failed > 0
						? `Hồ sơ có ${record.steps_failed} bước không đạt. Duyệt xong hồ sơ không sửa được nữa.`
						: "Các bước đều đạt. Duyệt xong hồ sơ không sửa được nữa. Duyệt lô vẫn làm ở trang lô."
				}
				onSubmit={() => submit.mutateAsync()}
				onApprove={(revision) => approve.mutateAsync(revision)}
				onReject={(reason) => reject.mutateAsync(reason)}
			/>
		</>
	);
}
