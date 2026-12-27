import { useForm } from "@tanstack/react-form";
import type { Equipment, EquipmentContent } from "#/api/equipment-api";
import { FormDialog } from "#/components/common/form-dialog";
import { toast } from "#/components/ui/toast";
import { CaseFieldInput } from "#/features/quality/cases/case-field-input";
import {
	caseSchema,
	toContent,
	toValues,
} from "#/features/quality/cases/fields";
import { applyServerErrors } from "#/lib/form-errors";
import { equipmentFields } from "../constants";
import { useSaveEquipment } from "../hooks";

export function EquipmentDialog({
	equipment,
	open,
	onOpenChange,
	onSaved,
}: {
	equipment?: Equipment;
	open: boolean;
	onOpenChange: (open: boolean) => void;
	onSaved?: (saved: Equipment) => void;
}) {
	const save = useSaveEquipment(equipment?.id, equipment?.revision ?? 0);
	const form = useForm({
		defaultValues: toValues(equipmentFields, equipment ?? { is_active: true }),
		validators: { onSubmit: caseSchema(equipmentFields) },
		onSubmit: async ({ value }) => {
			try {
				const { data } = await save.mutateAsync(
					toContent(equipmentFields, value) as EquipmentContent,
				);
				toast.add({
					type: "success",
					title: equipment ? "Đã lưu thiết bị" : "Đã thêm thiết bị",
				});
				onOpenChange(false);
				onSaved?.(data);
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
			className="sm:max-w-2xl"
			title={equipment ? `Sửa ${equipment.code}` : "Thêm thiết bị, phòng"}
			description="Đặt chu kỳ thì thiết bị quá hạn hiệu chuẩn, bảo trì sẽ hiện ở mục Cần xử lý."
		>
			<div className="grid gap-4 sm:grid-cols-2">
				{equipmentFields.map((def) => (
					<form.Field key={def.name} name={def.name}>
						{(field) => <CaseFieldInput def={def} field={field} form={form} />}
					</form.Field>
				))}
			</div>
		</FormDialog>
	);
}
