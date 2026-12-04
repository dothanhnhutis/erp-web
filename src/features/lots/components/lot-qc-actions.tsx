import { useForm } from "@tanstack/react-form";
import { CheckCircle2Icon, PauseCircleIcon, XCircleIcon } from "lucide-react";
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
import { applyServerErrors } from "#/lib/form-errors";
import { todayVN } from "#/lib/format";
import { optionalTextSchema } from "#/lib/master-data";
import { runAction } from "#/lib/run-action";
import { useLotMutations } from "../hooks";

/** Cảnh báo trước khi duyệt: hàng quản lý theo lô cần lô NCC có COA (BE chặn 409) */
export function releaseWarning(
	lot: LotDetail,
	lotManaged: boolean | undefined,
) {
	if (lot.is_expired) return "Lô đã hết hạn — không duyệt được.";
	if (!lotManaged || lot.source?.kind === "PRODUCTION_RECEIPT") return;
	if (!lot.vendor_lot)
		return "Hàng quản lý theo lô: cần gắn lô NCC (kèm COA) trước khi duyệt.";
	if (!lot.vendor_lot.has_coa)
		return "Lô NCC chưa có COA: tải COA lên trước khi duyệt.";
}

/**
 * Nút QC theo trạng thái lô (quyền LOT_QC):
 * chờ QC → Duyệt / Không đạt; đã duyệt → Không đạt / Tạm giữ; không đạt → Tạm giữ.
 */
export function LotQcActions({
	lot,
	lotManaged,
}: {
	lot: LotDetail;
	/** `items.is_lot_managed` của hàng (để cảnh báo thiếu lô NCC / COA) */
	lotManaged?: boolean;
}) {
	const canQc = usePermission("LOT_QC");
	const { reject, hold } = useLotMutations(lot.id);
	const [dialog, setDialog] = useState<"release" | "reject" | "hold" | null>(
		null,
	);
	if (!canQc) return null;

	const warning = releaseWarning(lot, lotManaged);

	return (
		<>
			{lot.status !== "QUARANTINE" && (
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
			{lot.status === "QUARANTINE" && (
				<Button
					onClick={() => setDialog("release")}
					title={warning}
					disabled={lot.is_expired}
				>
					<CheckCircle2Icon />
					Duyệt lô
				</Button>
			)}

			<ReleaseDialog
				open={dialog === "release"}
				onOpenChange={(open) => setDialog(open ? "release" : null)}
				lot={lot}
				warning={warning}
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
				description="Lô quay về trạng thái chờ QC để kiểm lại."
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
			description="Lô đạt QC được cất vào vị trí lưu trữ và dùng được cho xuất kho."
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
