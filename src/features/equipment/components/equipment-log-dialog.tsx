import { useForm, useStore } from "@tanstack/react-form";
import type { Equipment } from "#/api/equipment-api";
import { FormDialog } from "#/components/common/form-dialog";
import {
	SelectFormField,
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import { toast } from "#/components/ui/toast";
import { applyServerErrors } from "#/lib/form-errors";
import { toDateTimeLocal } from "#/lib/format";
import { logKindOptions } from "../constants";
import { useEquipmentLogs } from "../hooks";
import { asksNextDue, emptyLog, logSchema, toLogInput } from "../log-form";

const resultOptions = [
	{ value: "true", label: "Đạt" },
	{ value: "false", label: "Không đạt" },
];

export function EquipmentLogDialog({
	equipment,
	open,
	onOpenChange,
}: {
	equipment: Equipment;
	open: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	const { add } = useEquipmentLogs(equipment.id);
	const form = useForm({
		defaultValues: emptyLog(),
		validators: { onSubmit: logSchema },
		onSubmit: async ({ value }) => {
			try {
				await add.mutateAsync(toLogInput(value));
				toast.add({ type: "success", title: "Đã ghi nhật ký" });
				onOpenChange(false);
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});
	const nextDue = useStore(form.store, (s) => asksNextDue(s.values));
	return (
		<FormDialog
			open={open}
			onOpenChange={onOpenChange}
			form={form}
			title={`Ghi nhật ký ${equipment.code}`}
			description="Ghi rồi thì không sửa, không xoá được. Ghi nhầm thì ghi thêm dòng mới nói rõ."
			submitLabel="Ghi nhật ký"
		>
			<div className="grid gap-4 sm:grid-cols-2">
				<form.Field name="kind">
					{(field) => (
						<SelectFormField
							field={field}
							label="Việc đã làm"
							required
							options={logKindOptions}
						/>
					)}
				</form.Field>
				<form.Field name="performed_at">
					{(field) => (
						<TextFormField
							field={field}
							label="Thời điểm làm"
							required
							type="datetime-local"
							max={toDateTimeLocal(new Date().toISOString())}
						/>
					)}
				</form.Field>
				<form.Field name="details">
					{(field) => (
						<TextareaFormField
							className="sm:col-span-2"
							field={field}
							label="Nội dung đã làm"
							required
							maxLength={2000}
							placeholder="Vd: lau sàn, tường bằng cồn 70%; kiểm với quả cân chuẩn 1 kg"
						/>
					)}
				</form.Field>
				<form.Field name="reading">
					{(field) => (
						<TextFormField
							field={field}
							label="Số đo"
							maxLength={255}
							placeholder="Vd: 24 °C, 55%"
							description={
								equipment.limits ? `Cho phép: ${equipment.limits}` : undefined
							}
						/>
					)}
				</form.Field>
				<form.Field name="passed">
					{(field) => (
						<SelectFormField
							field={field}
							label="Kết quả"
							required
							options={resultOptions}
						/>
					)}
				</form.Field>
				{nextDue && (
					<form.Field name="next_due_on">
						{(field) => (
							<TextFormField
								className="sm:col-span-2"
								field={field}
								label="Hạn lần tới"
								type="date"
								description="Để trống thì tính theo chu kỳ đã đặt."
							/>
						)}
					</form.Field>
				)}
			</div>
		</FormDialog>
	);
}
