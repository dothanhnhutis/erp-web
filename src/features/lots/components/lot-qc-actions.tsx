import { useForm } from "@tanstack/react-form";
import { useNavigate } from "@tanstack/react-router";
import {
	CheckCircle2Icon,
	FileCheckIcon,
	FlaskConicalIcon,
	PauseCircleIcon,
	RotateCcwIcon,
	XCircleIcon,
} from "lucide-react";
import { useState } from "react";
import * as z from "zod";
import type { LotDetail } from "#/api/lot-api";
import { ConfirmDialog } from "#/components/common/confirm-dialog";
import { FormDialog } from "#/components/common/form-dialog";
import {
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import { Button } from "#/components/ui/button";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import { useOperationMode } from "#/features/operation-mode/queries";
import { applyServerErrors } from "#/lib/form-errors";
import { todayVN } from "#/lib/format";
import { optionalTextSchema } from "#/lib/master-data";
import { runAction } from "#/lib/run-action";
import { needsTestResult, releaseWarning } from "../constants";
import { useLotMutations } from "../hooks";
import { LotTestDialog } from "./lot-test-dialog";
import { canReevaluate, ReevaluateDialog } from "./reevaluate-dialog";

export function LotQcActions({
	lot,
	lotManaged,
}: {
	lot: LotDetail;
	lotManaged?: boolean;
}) {
	const canQc = usePermission("LOT_QC");
	const { mode, isBasic } = useOperationMode();
	const navigate = useNavigate();
	const { reject, hold, retest } = useLotMutations(lot.id);
	const [dialog, setDialog] = useState<
		"release" | "reject" | "hold" | "retest" | "reevaluate" | "test" | null
	>(null);
	if (!canQc) return null;

	const warning = releaseWarning(lot, lotManaged, mode);
	const releasable = lot.status === "QUARANTINE" || lot.status === "RETEST";

	const testable = needsTestResult(lot);

	return (
		<>
			{testable && (
				<Button
					variant={lot.test_status === "PENDING" ? "default" : "outline"}
					onClick={() => setDialog("test")}
				>
					<FileCheckIcon />
					Nhập kết quả kiểm nghiệm
				</Button>
			)}
			{lot.status === "RELEASED" && (
				<Button variant="outline" onClick={() => setDialog("retest")}>
					<RotateCcwIcon />
					Kiểm nghiệm lại
				</Button>
			)}
			{(lot.status === "RELEASED" || lot.status === "REJECTED") && (
				<Button variant="outline" onClick={() => setDialog("hold")}>
					<PauseCircleIcon />
					Tạm giữ
				</Button>
			)}
			{lot.status !== "REJECTED" && (
				<Button variant="outline" onClick={() => setDialog("reject")}>
					<XCircleIcon />
					Không đạt
				</Button>
			)}
			{canReevaluate(lot) && (
				<Button
					variant={lot.is_expired ? "default" : "outline"}
					onClick={() => setDialog("reevaluate")}
				>
					<FlaskConicalIcon />
					Đánh giá lại
				</Button>
			)}
			{releasable && !lot.is_expired && (
				<Button onClick={() => setDialog("release")} title={warning}>
					<CheckCircle2Icon />
					Duyệt lô
				</Button>
			)}

			{testable && (
				<LotTestDialog
					open={dialog === "test"}
					onOpenChange={(open) => setDialog(open ? "test" : null)}
					lot={lot}
					onFailed={() =>
						navigate({ to: "/lots/$lotId/recall", params: { lotId: lot.id } })
					}
				/>
			)}
			<ReleaseDialog
				open={dialog === "release"}
				onOpenChange={(open) => setDialog(open ? "release" : null)}
				lot={lot}
				warning={warning}
			/>
			{canReevaluate(lot) && (
				<ReevaluateDialog
					open={dialog === "reevaluate"}
					onOpenChange={(open) => setDialog(open ? "reevaluate" : null)}
					lot={lot}
				/>
			)}
			<ConfirmDialog
				open={dialog === "retest"}
				onOpenChange={(open) => setDialog(open ? "retest" : null)}
				title={`Kiểm nghiệm lại lô ${lot.lot_code}?`}
				description="Lô chuyển sang chờ kiểm nghiệm lại: nằm nguyên vị trí, khoá xuất sản xuất / bán tới khi QC duyệt lại hoặc chốt đánh giá lại."
				confirmLabel="Kiểm nghiệm lại"
				reason="optional"
				reasonLabel="Ghi chú"
				reasonMaxLength={1000}
				onConfirm={(notes) =>
					runAction(
						() => retest.mutateAsync(notes.trim() || null),
						"Lô đã chuyển sang chờ kiểm nghiệm lại",
					)
				}
			/>
			<ConfirmDialog
				open={dialog === "reject"}
				onOpenChange={(open) => setDialog(open ? "reject" : null)}
				title={`Lô ${lot.lot_code} không đạt?`}
				description="Lô không đạt chỉ được chuyển tới vị trí trả hàng / huỷ. Muốn duyệt lại phải tạm giữ trước."
				confirmLabel="Xác nhận không đạt"
				destructive
				reason="required"
				reasonLabel="Lý do không đạt"
				reasonMaxLength={1000}
				onConfirm={(notes) =>
					runAction(() => reject.mutateAsync(notes), "Đã đánh dấu lô không đạt")
				}
			/>
			<ConfirmDialog
				open={dialog === "hold"}
				onOpenChange={(open) => setDialog(open ? "hold" : null)}
				title={`Tạm giữ lô ${lot.lot_code}?`}
				description={
					isBasic
						? "Lô bị giữ lại, không xuất được cho tới khi có người duyệt lại."
						: "Lô quay về trạng thái chờ QC để kiểm lại."
				}
				confirmLabel="Tạm giữ"
				reason="required"
				reasonLabel="Lý do tạm giữ"
				reasonMaxLength={1000}
				onConfirm={(notes) =>
					runAction(() => hold.mutateAsync(notes), "Đã tạm giữ lô")
				}
			/>
		</>
	);
}

const releaseSchema = z.object({
	notes: optionalTextSchema(1000, "Ghi chú"),
	retest_date: z
		.string()
		.refine((v) => !v || v > todayVN(), "Ngày kiểm lại phải sau hôm nay"),
});

function ReleaseDialog({
	open,
	onOpenChange,
	lot,
	warning,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	lot: LotDetail;
	warning?: string;
}) {
	const { release } = useLotMutations(lot.id);
	const form = useForm({
		defaultValues: { notes: "", retest_date: "" },
		validators: { onSubmit: releaseSchema },
		onSubmit: async ({ value }) => {
			try {
				await release.mutateAsync({
					notes: value.notes.trim() || null,
					retest_date: value.retest_date || null,
				});
				toast.add({ type: "success", title: `Đã duyệt lô ${lot.lot_code}` });
				onOpenChange(false);
				form.reset();
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});

	return (
		<FormDialog
			open={open}
			onOpenChange={onOpenChange}
			form={form}
			title={`Duyệt lô ${lot.lot_code}`}
			description={
				lot.status === "RETEST"
					? "Kiểm nghiệm lại đạt, giữ nguyên hạn dùng: lô dùng lại được cho xuất kho. Muốn gia hạn hạn dùng hãy dùng “Đánh giá lại”."
					: "Lô đạt QC được cất vào vị trí lưu trữ và dùng được cho xuất kho."
			}
			submitLabel="Duyệt lô"
		>
			{warning && (
				<div className="rounded-2xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
					{warning}
				</div>
			)}
			<form.Field name="retest_date">
				{(field) => (
					<TextFormField
						field={field}
						label="Ngày kiểm lại"
						type="date"
						description="Tuỳ chọn. Đến ngày này hệ thống nhắc kiểm lại lô."
					/>
				)}
			</form.Field>
			<form.Field name="notes">
				{(field) => (
					<TextareaFormField
						field={field}
						label="Ghi chú QC"
						rows={3}
						maxLength={1000}
					/>
				)}
			</form.Field>
		</FormDialog>
	);
}
