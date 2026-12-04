import { useForm } from "@tanstack/react-form";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate } from "@tanstack/react-router";
import {
	BanIcon,
	CheckIcon,
	CopyIcon,
	FactoryIcon,
	SendIcon,
	Undo2Icon,
} from "lucide-react";
import { useState } from "react";
import * as z from "zod";
import type { BomDetail } from "#/api/bom-api";
import { ConfirmDialog } from "#/components/common/confirm-dialog";
import { DeleteAction } from "#/components/common/delete-action";
import { FormDialog } from "#/components/common/form-dialog";
import { TextFormField } from "#/components/common/form-fields";
import { Button, buttonVariants } from "#/components/ui/button";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import { authQueryOptions } from "#/features/auth/queries";
import { applyServerErrors } from "#/lib/form-errors";
import { formatDate, todayVN } from "#/lib/format";
import { runAction } from "#/lib/run-action";
import { useBomMutations, useCreateBom } from "../hooks";

type Dialog = "submit" | "approve" | "reject" | "obsolete" | "copy" | null;

/**
 * Hành động theo trạng thái công thức:
 * - Nháp chưa gửi: Xoá / Gửi duyệt. Nháp đã gửi: Trả lại / Duyệt (người lập không tự duyệt).
 * - Đang dùng: Ngưng dùng / Tạo lệnh SX. Mọi trạng thái: Tạo phiên bản mới (chép).
 * `dirty`: trình soạn còn thay đổi chưa lưu → chặn gửi duyệt (BE gửi bản đã lưu).
 */
export function BomActions({
	bom,
	dirty,
}: {
	bom: BomDetail;
	dirty?: boolean;
}) {
	const navigate = useNavigate();
	const { data: me } = useQuery(authQueryOptions);
	const canUpdate = usePermission("BOM_UPDATE");
	const canApprove = usePermission("BOM_APPROVE");
	const canCreate = usePermission("BOM_CREATE");
	const canDelete = usePermission("BOM_DELETE");
	const canCreateOrder = usePermission("PRODUCTION_ORDER_CREATE");
	const { submit, approve, reject, obsolete, remove } = useBomMutations(bom.id);
	const [dialog, setDialog] = useState<Dialog>(null);
	const openChange = (name: Dialog) => (open: boolean) =>
		setDialog(open ? name : null);

	const label = `${bom.item.code} v${bom.version}`;
	const isDraft = bom.status === "DRAFT";
	const selfCreated = me?.id === bom.created_by.id;

	return (
		<>
			{isDraft && !bom.submitted && canDelete && (
				<DeleteAction
					variant="outline"
					label="Xoá"
					title={`Xoá công thức nháp ${label}?`}
					successMessage="Đã xoá công thức"
					onDelete={() => remove.mutateAsync()}
					onDeleted={() => navigate({ to: "/boms", replace: true })}
				/>
			)}
			{canCreate && (
				<Button variant="outline" onClick={() => setDialog("copy")}>
					<CopyIcon />
					Tạo phiên bản mới
				</Button>
			)}
			{bom.status === "ACTIVE" && canApprove && (
				<Button variant="outline" onClick={() => setDialog("obsolete")}>
					<BanIcon />
					Ngưng dùng
				</Button>
			)}
			{bom.status === "ACTIVE" && canCreateOrder && (
				<Link
					to="/production-orders/new"
					search={{ bom_id: bom.id }}
					className={buttonVariants()}
				>
					<FactoryIcon />
					Tạo lệnh SX
				</Link>
			)}
			{isDraft && !bom.submitted && canUpdate && (
				<Button
					disabled={dirty}
					title={dirty ? "Lưu công thức trước khi gửi duyệt" : undefined}
					onClick={() => setDialog("submit")}
				>
					<SendIcon />
					Gửi duyệt
				</Button>
			)}
			{isDraft && bom.submitted && canApprove && (
				<>
					<Button variant="outline" onClick={() => setDialog("reject")}>
						<Undo2Icon />
						Trả lại
					</Button>
					<Button
						disabled={selfCreated}
						title={
							selfCreated
								? "Người duyệt công thức phải khác người lập"
								: undefined
						}
						onClick={() => setDialog("approve")}
					>
						<CheckIcon />
						Duyệt
					</Button>
				</>
			)}

			<ConfirmDialog
				open={dialog === "submit"}
				onOpenChange={openChange("submit")}
				title={`Gửi duyệt công thức ${label}?`}
				description="Sau khi gửi, công thức không sửa được cho tới khi được duyệt hoặc bị trả lại."
				confirmLabel="Gửi duyệt"
				onConfirm={() => runAction(() => submit.mutateAsync(), "Đã gửi duyệt")}
			/>
			<ConfirmDialog
				open={dialog === "approve"}
				onOpenChange={openChange("approve")}
				title={`Duyệt công thức ${label}?`}
				description={`Công thức chuyển sang đang dùng, hiệu lực từ ${formatDate(bom.effective_from)}${bom.effective_to ? ` đến trước ${formatDate(bom.effective_to)}` : ""}. Lệnh sản xuất mới của hàng sẽ dùng công thức này trong khoảng hiệu lực.`}
				confirmLabel="Duyệt"
				onConfirm={() =>
					runAction(() => approve.mutateAsync(), "Đã duyệt công thức")
				}
			/>
			<ConfirmDialog
				open={dialog === "reject"}
				onOpenChange={openChange("reject")}
				title={`Trả lại công thức ${label}?`}
				description="Công thức về nháp để người lập sửa; lý do được lưu kèm công thức."
				confirmLabel="Trả lại"
				destructive
				reason="required"
				reasonLabel="Lý do trả lại"
				reasonMaxLength={1000}
				onConfirm={(reason) =>
					runAction(() => reject.mutateAsync(reason), "Đã trả lại công thức")
				}
			/>
			<ConfirmDialog
				open={dialog === "obsolete"}
				onOpenChange={openChange("obsolete")}
				title={`Ngưng dùng công thức ${label}?`}
				description="Lệnh sản xuất mới không dùng được công thức này nữa; lệnh đã lập vẫn giữ nguyên định mức."
				confirmLabel="Ngưng dùng"
				destructive
				onConfirm={() =>
					runAction(() => obsolete.mutateAsync(), "Đã ngưng dùng công thức")
				}
			/>
			<CopyBomDialog
				open={dialog === "copy"}
				onOpenChange={openChange("copy")}
				bom={bom}
			/>
		</>
	);
}

const copySchema = z.object({
	effective_from: z.iso.date("Vui lòng chọn ngày bắt đầu hiệu lực"),
});

/** Chép sang version mới (nháp) hiệu lực từ ngày chọn → mở bản mới */
function CopyBomDialog({
	open,
	onOpenChange,
	bom,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	bom: BomDetail;
}) {
	const navigate = useNavigate();
	const { copy } = useCreateBom();
	const form = useForm({
		defaultValues: { effective_from: todayVN() },
		validators: { onSubmit: copySchema },
		onSubmit: async ({ value }) => {
			try {
				const { data } = await copy.mutateAsync({
					id: bom.id,
					effectiveFrom: value.effective_from,
				});
				toast.add({
					type: "success",
					title: `Đã tạo ${data.item.code} v${data.version} (nháp)`,
				});
				onOpenChange(false);
				await navigate({ to: "/boms/$bomId", params: { bomId: data.id } });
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
			title={`Tạo phiên bản mới từ ${bom.item.code} v${bom.version}`}
			description="Chép đầu công thức, pha và dòng sang một bản nháp mới để sửa rồi gửi duyệt."
			submitLabel="Tạo bản nháp"
		>
			<form.Field name="effective_from">
				{(field) => (
					<TextFormField
						field={field}
						label="Hiệu lực từ"
						type="date"
						required
					/>
				)}
			</form.Field>
		</FormDialog>
	);
}
