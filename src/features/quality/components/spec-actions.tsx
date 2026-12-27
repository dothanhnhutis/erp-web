import { useNavigate } from "@tanstack/react-router";
import { BanIcon, CopyIcon } from "lucide-react";
import type { ItemSpecDetail } from "#/api/quality-api";
import { DeleteAction } from "#/components/common/delete-action";
import { Button } from "#/components/ui/button";
import { Spinner } from "#/components/ui/spinner";
import { usePermission } from "#/features/auth/permissions";
import { runAction } from "#/lib/run-action";
import { useSpecMutations } from "../hooks";
import { PrintSheetButton } from "./quality-sheet";
import { ReasonAction, ReviewActions } from "./review-actions";
import { SpecSheet } from "./spec-view";

export function SpecActions({
	spec,
	dirty,
}: {
	spec: ItemSpecDetail;
	dirty: boolean;
}) {
	const navigate = useNavigate();
	const canQc = usePermission("LOT_QC");
	const { copy, submit, approve, reject, obsolete, remove } = useSpecMutations(
		spec.id,
	);
	const label = `tiêu chuẩn ${spec.item.code} v${spec.version}`;
	const draft = spec.status === "DRAFT" && !spec.submitted;
	const newVersion = () =>
		runAction(async () => {
			const { data } = await copy.mutateAsync();
			await navigate({
				to: "/item-specs/$specId",
				params: { specId: data.id },
			});
		}, "Đã tạo bản nháp mới");

	return (
		<>
			{!draft && (
				<PrintSheetButton>
					<SpecSheet spec={spec} />
				</PrintSheetButton>
			)}
			{draft && canQc && (
				<DeleteAction
					variant="outline"
					title={`Xoá ${label}?`}
					successMessage="Đã xoá bản nháp"
					onDelete={() => remove.mutateAsync()}
					onDeleted={() => navigate({ to: "/item-specs", replace: true })}
				/>
			)}
			{spec.status !== "DRAFT" && canQc && (
				<Button
					variant="outline"
					disabled={copy.isPending}
					onClick={() => newVersion().catch(() => {})}
				>
					{copy.isPending ? <Spinner /> : <CopyIcon />}
					Tạo phiên bản mới
				</Button>
			)}
			{spec.status === "ACTIVE" && canQc && (
				<ReasonAction
					icon={BanIcon}
					label="Ngưng dùng"
					title={`Ngưng dùng ${label}?`}
					description="Lô mới của hàng này sẽ không còn tiêu chuẩn để lập phiếu kiểm nghiệm cho tới khi có bản khác được duyệt. Phiếu đã lập giữ nguyên."
					success="Đã ngưng dùng tiêu chuẩn"
					onConfirm={(reason) => obsolete.mutateAsync(reason)}
				/>
			)}
			<ReviewActions
				doc={spec}
				label={label}
				stage={draft ? "draft" : spec.status === "DRAFT" ? "submitted" : "done"}
				canWrite={canQc}
				canApprove={canQc}
				dirty={dirty}
				submitBlocked={
					spec.criteria.length === 0
						? "Thêm ít nhất một chỉ tiêu trước khi gửi duyệt"
						: undefined
				}
				approveNote="Bản này thành tiêu chuẩn đang dùng; bản đang dùng trước đó (nếu có) tự ngưng. Phiếu kiểm nghiệm lập từ lúc này lấy chỉ tiêu của bản mới."
				onSubmit={() => submit.mutateAsync()}
				onApprove={(revision) => approve.mutateAsync(revision)}
				onReject={(reason) => reject.mutateAsync(reason)}
			/>
		</>
	);
}
