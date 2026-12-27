import { BanIcon } from "lucide-react";
import type { TestReportDetail } from "#/api/quality-api";
import { usePermission } from "#/features/auth/permissions";
import { useReportMutations } from "../hooks";
import { PrintSheetButton } from "./quality-sheet";
import { ReportSheet } from "./report-view";
import { ReasonAction, ReviewActions } from "./review-actions";

export function ReportActions({
	report,
	dirty,
}: {
	report: TestReportDetail;
	dirty: boolean;
}) {
	const canQc = usePermission("LOT_QC");
	const { submit, approve, reject, cancel } = useReportMutations(report.id);
	const label = `phiếu ${report.report_number}`;
	const failed = report.result === "FAIL";
	return (
		<>
			<PrintSheetButton>
				<ReportSheet report={report} />
			</PrintSheetButton>
			{canQc && (report.status === "DRAFT" || report.status === "APPROVED") && (
				<ReasonAction
					icon={BanIcon}
					label="Huỷ phiếu"
					title={`Huỷ ${label}?`}
					description={
						report.status === "APPROVED"
							? "Phiếu không còn được tính cho lô. Trạng thái của lô giữ nguyên, muốn đổi phải vào trang lô."
							: "Phiếu được giữ lại ở trạng thái đã huỷ."
					}
					success="Đã huỷ phiếu"
					reasonLabel="Lý do huỷ"
					onConfirm={(reason) => cancel.mutateAsync(reason)}
				/>
			)}
			<ReviewActions
				doc={report}
				label={label}
				stage={
					report.status === "DRAFT"
						? "draft"
						: report.status === "SUBMITTED"
							? "submitted"
							: "done"
				}
				canWrite={canQc}
				canApprove={canQc}
				dirty={dirty}
				submitBlocked={
					!report.tested_on
						? "Nhập ngày kiểm trước khi gửi duyệt"
						: report.results.some((r) => r.passed === null)
							? "Nhập đủ kết quả các chỉ tiêu trước khi gửi duyệt"
							: undefined
				}
				approveNote={
					failed
						? `Phiếu có chỉ tiêu không đạt: duyệt xong lô ${report.lot.lot_code} chuyển sang không đạt, không xuất được nữa.`
						: `Phiếu đạt: lô ${report.lot.lot_code} đủ kết quả kiểm nghiệm. Duyệt lô vẫn làm ở trang lô.`
				}
				onSubmit={() => submit.mutateAsync()}
				onApprove={(revision) => approve.mutateAsync(revision)}
				onReject={(reason) => reject.mutateAsync(reason)}
			/>
		</>
	);
}
