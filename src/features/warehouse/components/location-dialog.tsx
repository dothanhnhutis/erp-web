import { useForm } from "@tanstack/react-form";
import * as z from "zod";
import type { Location } from "#/api/warehouse-api";
import { DeleteAction } from "#/components/common/delete-action";
import { FormDialog } from "#/components/common/form-dialog";
import {
	CheckboxFormField,
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import { applyServerErrors } from "#/lib/form-errors";
import {
	changedFields,
	codeSchema,
	nameSchema,
	normalizeCode,
	optionalTextSchema,
} from "#/lib/master-data";
import { WAREHOUSE_CODE_MAX } from "../constants";
import { useDeleteLocation, useSaveLocation } from "../hooks";

const schema = z.object({
	code: codeSchema(WAREHOUSE_CODE_MAX),
	name: nameSchema(150, "tên kho"),
	address: optionalTextSchema(500, "Địa chỉ"),
	is_active: z.boolean(),
});

/** Tạo (`location` vắng mặt) / sửa kho */
export function LocationDialog({
	open,
	onOpenChange,
	location,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	location?: Location;
}) {
	const canSave = usePermission(
		location ? "WAREHOUSE_UPDATE" : "WAREHOUSE_CREATE",
	);
	const canDelete = usePermission("WAREHOUSE_DELETE");
	const save = useSaveLocation(location?.id);
	const remove = useDeleteLocation();

	const form = useForm({
		defaultValues: {
			code: location?.code ?? "",
			name: location?.name ?? "",
			address: location?.address ?? "",
			is_active: location?.is_active ?? true,
		},
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			const input = {
				code: normalizeCode(value.code),
				name: value.name.trim(),
				address: value.address.trim(),
			};
			try {
				if (location) {
					const patch = changedFields(
						{ ...input, is_active: value.is_active },
						location,
					);
					if (Object.keys(patch).length > 0) await save.mutateAsync(patch);
					toast.add({ type: "success", title: "Đã cập nhật kho" });
				} else {
					await save.mutateAsync({
						...input,
						address: input.address || undefined,
					});
					toast.add({ type: "success", title: "Đã tạo kho" });
				}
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
			title={location ? `Kho ${location.code}` : "Thêm kho"}
			readOnly={!canSave}
			submitLabel={location ? "Lưu" : "Tạo kho"}
			footerStart={
				location &&
				canDelete && (
					<DeleteAction
						title={`Xoá kho ${location.code}?`}
						description="Chỉ xoá được kho chưa có khu vực và chưa được sử dụng. Kho đã dùng hãy tắt thay vì xoá."
						disabledReason={
							location.zone_count > 0
								? `Còn ${location.zone_count} khu vực trong kho`
								: undefined
						}
						successMessage="Đã xoá kho"
						onDelete={() => remove.mutateAsync(location.id)}
						onDeleted={() => onOpenChange(false)}
					/>
				)
			}
		>
			<form.Field name="code">
				{(field) => (
					<TextFormField
						field={field}
						label="Mã kho"
						required
						maxLength={WAREHOUSE_CODE_MAX}
						normalize={(v) => v.toUpperCase()}
						placeholder="VD: KHO-01"
						disabled={!canSave}
					/>
				)}
			</form.Field>
			<form.Field name="name">
				{(field) => (
					<TextFormField
						field={field}
						label="Tên kho"
						required
						maxLength={150}
						disabled={!canSave}
					/>
				)}
			</form.Field>
			<form.Field name="address">
				{(field) => (
					<TextareaFormField
						field={field}
						label="Địa chỉ"
						rows={2}
						maxLength={500}
						disabled={!canSave}
					/>
				)}
			</form.Field>
			{location && (
				<form.Field name="is_active">
					{(field) => (
						<CheckboxFormField
							field={field}
							label="Đang sử dụng"
							description="Tắt kho → mọi khu vực, vị trí trong kho không chọn được khi lập phiếu."
							disabled={!canSave}
						/>
					)}
				</form.Field>
			)}
		</FormDialog>
	);
}
