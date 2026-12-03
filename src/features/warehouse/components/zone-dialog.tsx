import { useForm } from "@tanstack/react-form";
import * as z from "zod";
import type { Location, Zone, ZoneType } from "#/api/warehouse-api";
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
import { WAREHOUSE_CODE_MAX, zoneTypeOptions } from "../constants";
import { useDeleteZone, useSaveZone } from "../hooks";
import { LocationCombobox } from "./warehouse-comboboxes";

const schema = z.object({
	location: z.custom<Location | null>().refine((v) => !!v, "Vui lòng chọn kho"),
	code: codeSchema(WAREHOUSE_CODE_MAX),
	name: nameSchema(150, "tên khu vực"),
	zone_type: z.string().min(1, "Vui lòng chọn loại khu vực"),
	is_active: z.boolean(),
});

/** Tạo / sửa khu vực. Khu vực không chuyển được sang kho khác */
export function ZoneDialog({
	open,
	onOpenChange,
	zone,
	defaultLocation,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	zone?: Zone;
	/** Kho chọn sẵn khi tạo (vd đang lọc theo kho) */
	defaultLocation?: Location | null;
}) {
	const canSave = usePermission(zone ? "WAREHOUSE_UPDATE" : "WAREHOUSE_CREATE");
	const canDelete = usePermission("WAREHOUSE_DELETE");
	const save = useSaveZone(zone?.id);
	const remove = useDeleteZone();

	const form = useForm({
		defaultValues: {
			location: (defaultLocation ?? null) as Location | null,
			code: zone?.code ?? "",
			name: zone?.name ?? "",
			zone_type: (zone?.zone_type ?? "") as string,
			is_active: zone?.is_active ?? true,
		},
		validators: {
			onSubmit: zone
				? schema.extend({ location: z.custom<Location | null>() })
				: schema,
		},
		onSubmit: async ({ value }) => {
			const input = {
				code: normalizeCode(value.code),
				name: value.name.trim(),
				zone_type: value.zone_type as ZoneType,
			};
			try {
				if (zone) {
					const patch = changedFields(
						{ ...input, is_active: value.is_active },
						zone,
					);
					if (Object.keys(patch).length > 0) await save.mutateAsync(patch);
					toast.add({ type: "success", title: "Đã cập nhật khu vực" });
				} else {
					await save.mutateAsync({
						...input,
						location_id: (value.location as Location).id,
					});
					toast.add({ type: "success", title: "Đã tạo khu vực" });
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
			title={zone ? `Khu vực ${zone.code}` : "Thêm khu vực"}
			readOnly={!canSave}
			submitLabel={zone ? "Lưu" : "Tạo khu vực"}
			footerStart={
				zone &&
				canDelete && (
					<DeleteAction
						title={`Xoá khu vực ${zone.code}?`}
						description="Chỉ xoá được khu vực chưa có vị trí và chưa được sử dụng."
						disabledReason={
							zone.bin_count > 0
								? `Còn ${zone.bin_count} vị trí trong khu vực`
								: undefined
						}
						successMessage="Đã xoá khu vực"
						onDelete={() => remove.mutateAsync(zone.id)}
						onDeleted={() => onOpenChange(false)}
					/>
				)
			}
		>
			{zone ? (
				<Field>
					<FieldLabel>Kho</FieldLabel>
					<Input
						value={`${zone.location.code} — ${zone.location.name}`}
						disabled
					/>
					<FieldDescription>
						Khu vực không chuyển được sang kho khác.
					</FieldDescription>
				</Field>
			) : (
				<form.Field name="location">
					{(field) => (
						<Field data-invalid={field.state.meta.errors.length > 0}>
							<FieldLabel htmlFor={field.name}>
								Kho<span className="text-destructive">*</span>
							</FieldLabel>
							<LocationCombobox
								id={field.name}
								value={field.state.value}
								onChange={field.handleChange}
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
						label="Mã khu vực"
						required
						maxLength={WAREHOUSE_CODE_MAX}
						normalize={(v) => v.toUpperCase()}
						disabled={!canSave}
					/>
				)}
			</form.Field>
			<form.Field name="name">
				{(field) => (
					<TextFormField
						field={field}
						label="Tên khu vực"
						required
						maxLength={150}
						disabled={!canSave}
					/>
				)}
			</form.Field>
			<form.Field name="zone_type">
				{(field) => (
					<SelectFormField
						field={field}
						label="Loại khu vực"
						description="Loại hàng được cất trong khu vực này."
						required
						options={zoneTypeOptions}
						disabled={!canSave}
					/>
				)}
			</form.Field>
			{zone && (
				<form.Field name="is_active">
					{(field) => (
						<CheckboxFormField
							field={field}
							label="Đang sử dụng"
							description="Tắt khu vực → các vị trí bên trong không chọn được khi lập phiếu."
							disabled={!canSave}
						/>
					)}
				</form.Field>
			)}
		</FormDialog>
	);
}
