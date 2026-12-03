import { useForm } from "@tanstack/react-form";
import * as z from "zod";
import type { Bin, BinType, Zone } from "#/api/warehouse-api";
import { DeleteAction } from "#/components/common/delete-action";
import { FormDialog } from "#/components/common/form-dialog";
import {
	CheckboxFormField,
	SelectFormField,
	TextFormField,
} from "#/components/common/form-fields";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldLabel,
} from "#/components/ui/field";
import { Input } from "#/components/ui/input";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import { applyServerErrors, toFieldErrors } from "#/lib/form-errors";
import {
	changedFields,
	codeSchema,
	nameSchema,
	normalizeCode,
} from "#/lib/master-data";
import { binTypeOptions, WAREHOUSE_CODE_MAX } from "../constants";
import { useDeleteBin, useSaveBin } from "../hooks";
import { ZoneCombobox } from "./warehouse-comboboxes";

const schema = z.object({
	zone: z.custom<Zone | null>().refine((v) => !!v, "Vui lòng chọn khu vực"),
	code: codeSchema(WAREHOUSE_CODE_MAX),
	name: nameSchema(150, "tên vị trí"),
	bin_type: z.string().min(1, "Vui lòng chọn loại vị trí"),
	is_active: z.boolean(),
});

/** Tạo / sửa vị trí. Vị trí không chuyển được sang khu vực khác */
export function BinDialog({
	open,
	onOpenChange,
	bin,
	defaultZone,
	locationId,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	bin?: Bin;
	defaultZone?: Zone | null;
	/** Giới hạn ô chọn khu vực trong một kho */
	locationId?: string;
}) {
	const canSave = usePermission(bin ? "WAREHOUSE_UPDATE" : "WAREHOUSE_CREATE");
	const canDelete = usePermission("WAREHOUSE_DELETE");
	const save = useSaveBin(bin?.id);
	const remove = useDeleteBin();

	const form = useForm({
		defaultValues: {
			zone: (defaultZone ?? null) as Zone | null,
			code: bin?.code ?? "",
			name: bin?.name ?? "",
			bin_type: (bin?.bin_type ?? "") as string,
			is_active: bin?.is_active ?? true,
		},
		validators: {
			onSubmit: bin ? schema.extend({ zone: z.custom<Zone | null>() }) : schema,
		},
		onSubmit: async ({ value }) => {
			const input = {
				code: normalizeCode(value.code),
				name: value.name.trim(),
				bin_type: value.bin_type as BinType,
			};
			try {
				if (bin) {
					const patch = changedFields(
						{ ...input, is_active: value.is_active },
						bin,
					);
					if (Object.keys(patch).length > 0) await save.mutateAsync(patch);
					toast.add({ type: "success", title: "Đã cập nhật vị trí" });
				} else {
					await save.mutateAsync({
						...input,
						zone_id: (value.zone as Zone).id,
					});
					toast.add({ type: "success", title: "Đã tạo vị trí" });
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
			title={bin ? `Vị trí ${bin.code}` : "Thêm vị trí"}
			readOnly={!canSave}
			submitLabel={bin ? "Lưu" : "Tạo vị trí"}
			footerStart={
				bin &&
				canDelete && (
					<DeleteAction
						title={`Xoá vị trí ${bin.code}?`}
						description="Chỉ xoá được vị trí chưa từng chứa hàng. Vị trí đã dùng hãy tắt thay vì xoá."
						successMessage="Đã xoá vị trí"
						onDelete={() => remove.mutateAsync(bin.id)}
						onDeleted={() => onOpenChange(false)}
					/>
				)
			}
		>
			{bin ? (
				<Field>
					<FieldLabel>Khu vực</FieldLabel>
					<Input
						value={`${bin.location.code} / ${bin.zone.code} — ${bin.zone.name}`}
						disabled
					/>
					<FieldDescription>
						Vị trí không chuyển được sang khu vực khác.
					</FieldDescription>
				</Field>
			) : (
				<form.Field name="zone">
					{(field) => (
						<Field data-invalid={field.state.meta.errors.length > 0}>
							<FieldLabel htmlFor={field.name}>
								Khu vực<span className="text-destructive">*</span>
							</FieldLabel>
							<ZoneCombobox
								id={field.name}
								value={field.state.value}
								onChange={field.handleChange}
								locationId={locationId}
								usableOnly
								invalid={field.state.meta.errors.length > 0}
								disabled={!canSave}
							/>
							<FieldError errors={toFieldErrors(field.state.meta.errors)} />
						</Field>
					)}
				</form.Field>
			)}
			<form.Field name="code">
				{(field) => (
					<TextFormField
						field={field}
						label="Mã vị trí"
						required
						maxLength={WAREHOUSE_CODE_MAX}
						normalize={(v) => v.toUpperCase()}
						placeholder="VD: A-01-02"
						disabled={!canSave}
					/>
				)}
			</form.Field>
			<form.Field name="name">
				{(field) => (
					<TextFormField
						field={field}
						label="Tên vị trí"
						required
						maxLength={150}
						disabled={!canSave}
					/>
				)}
			</form.Field>
			<form.Field name="bin_type">
				{(field) => (
					<SelectFormField
						field={field}
						label="Loại vị trí"
						description="Quyết định trạng thái QC của lô được cất vào đây."
						required
						options={binTypeOptions}
						disabled={!canSave}
					/>
				)}
			</form.Field>
			{bin && (
				<form.Field name="is_active">
					{(field) => (
						<CheckboxFormField
							field={field}
							label="Đang sử dụng"
							disabled={!canSave}
						/>
					)}
				</form.Field>
			)}
		</FormDialog>
	);
}
