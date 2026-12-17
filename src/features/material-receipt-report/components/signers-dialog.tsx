import { useForm } from "@tanstack/react-form";
import * as z from "zod";
import type { ReportSigners } from "#/api/material-receipt-report-api";
import { FormDialog } from "#/components/common/form-dialog";
import { TextFormField } from "#/components/common/form-fields";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import { applyServerErrors } from "#/lib/form-errors";
import { formatDateTime, userName } from "#/lib/format";
import { useUpdateSigners } from "../queries";

const schema = z.object({
	names: z.array(z.string().trim().max(100, "Họ tên tối đa 100 ký tự")),
});

export function SignersDialog({
	open,
	onOpenChange,
	data,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	data: ReportSigners;
}) {
	const canEdit = usePermission("GOODS_RECEIPT_POST");
	const update = useUpdateSigners();
	const form = useForm({
		defaultValues: { names: data.signers.map((s) => s.name) },
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			try {
				await update.mutateAsync(value.names.map((name) => name.trim()));
				toast.add({ type: "success", title: "Đã lưu người ký" });
				onOpenChange(false);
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
			title="Người ký bảng kiểm nhập"
			description={
				data.updated_at
					? `Tên được in cuối file Word và dùng lại cho các tháng sau. Sửa lần cuối: ${userName(data.updated_by)}, ${formatDateTime(data.updated_at)}.`
					: "Tên được in cuối file Word và dùng lại cho các tháng sau. Bỏ trống thì chừa chỗ để ghi tay."
			}
			readOnly={!canEdit}
		>
			{data.signers.map((signer, index) => (
				<form.Field key={signer.position} name={`names[${index}]`}>
					{(field) => (
						<TextFormField
							field={field}
							label={signer.title}
							placeholder="Họ và tên"
							maxLength={100}
							autoComplete="off"
							disabled={!canEdit}
						/>
					)}
				</form.Field>
			))}
		</FormDialog>
	);
}
