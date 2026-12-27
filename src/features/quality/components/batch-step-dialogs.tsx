import { useForm, useStore } from "@tanstack/react-form";
import type { BatchStep } from "#/api/quality-api";
import { FormDialog } from "#/components/common/form-dialog";
import {
	FormField,
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import { StatusBadge } from "#/components/common/status-badge";
import { Button } from "#/components/ui/button";
import { toast } from "#/components/ui/toast";
import { EquipmentCombobox } from "#/features/equipment/components/equipment-combobox";
import { applyServerErrors } from "#/lib/form-errors";
import { toDateTimeLocal } from "#/lib/format";
import { criterionLimit, testResultMap } from "../constants";
import { useBatchRecordMutations } from "../hooks";
import {
	emptyStep,
	newStepSchema,
	stepOutcome,
	stepResultSchema,
	toResultInput,
	toResultValues,
	toStepInput,
} from "../step-form";
import { CriterionFields } from "./criteria-fields";

type DialogProps = {
	recordId: string;
	open: boolean;
	onOpenChange: (open: boolean) => void;
};

export function RecordStepDialog({
	recordId,
	step,
	open,
	onOpenChange,
}: DialogProps & { step: BatchStep }) {
	const { recordStep } = useBatchRecordMutations(recordId);
	const form = useForm({
		defaultValues: toResultValues(step),
		validators: { onSubmit: stepResultSchema(step) },
		onSubmit: async ({ value }) => {
			try {
				await recordStep.mutateAsync({
					stepId: step.id,
					input: toResultInput(step, value),
				});
				toast.add({ type: "success", title: `Đã ghi bước ${step.line_no}` });
				onOpenChange(false);
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});
	const outcome = useStore(form.store, (s) => stepOutcome(step, s.values));
	const now = toDateTimeLocal(new Date().toISOString());
	const numeric = step.kind === "NUMERIC";

	return (
		<FormDialog
			open={open}
			onOpenChange={onOpenChange}
			form={form}
			title={`${step.done ? "Sửa" : "Ghi"} bước ${step.line_no}: ${step.name}`}
			description={`Yêu cầu: ${criterionLimit(step)}${step.method ? ` · ${step.method}` : ""}`}
			submitLabel="Ghi kết quả"
		>
			<div className="space-y-4">
				{numeric ? (
					<form.Field name="value">
						{(field) => (
							<TextFormField
								field={field}
								label="Kết quả đo"
								required
								inputMode="decimal"
								suffix={
									<span className="flex items-center gap-2">
										{step.unit}
										{outcome !== null && (
											<StatusBadge
												status={outcome ? "PASS" : "FAIL"}
												map={testResultMap}
											/>
										)}
									</span>
								}
							/>
						)}
					</form.Field>
				) : (
					<form.Field name="passed">
						{(field) => (
							<FormField field={field} label="Kết luận" required>
								<div className="flex gap-2">
									{[true, false].map((passed) => (
										<Button
											key={String(passed)}
											type="button"
											variant={
												field.state.value === passed
													? passed
														? "default"
														: "destructive"
													: "outline"
											}
											aria-pressed={field.state.value === passed}
											onClick={() => field.handleChange(passed)}
										>
											{passed ? "Đạt" : "Không đạt"}
										</Button>
									))}
								</div>
							</FormField>
						)}
					</form.Field>
				)}
				<form.Field name="observed">
					{(field) => (
						<TextareaFormField
							field={field}
							label="Ghi nhận thực tế"
							required={outcome === false}
							rows={2}
							maxLength={500}
							placeholder="Vd: 75 °C, khuấy 20 phút, tan hết"
						/>
					)}
				</form.Field>
				<form.Field name="equipment">
					{(field) => (
						<div className="space-y-2">
							<TextFormField
								field={field}
								label="Thiết bị sử dụng"
								maxLength={255}
								placeholder="Vd: Nồi nhũ hoá 200 L, cân số 3"
							/>
							<EquipmentCombobox
								id="equipment-picker"
								onPick={(e) => {
									const used = field.state.value.trim();
									const name = `${e.code} ${e.name}`;
									if (!used.includes(name))
										field.handleChange(used ? `${used}, ${name}` : name);
								}}
							/>
						</div>
					)}
				</form.Field>
				<div className="grid gap-4 sm:grid-cols-2">
					<form.Field name="started_at">
						{(field) => (
							<TextFormField
								field={field}
								label="Giờ bắt đầu"
								type="datetime-local"
								max={now}
							/>
						)}
					</form.Field>
					<form.Field name="ended_at">
						{(field) => (
							<TextFormField
								field={field}
								label="Giờ kết thúc"
								type="datetime-local"
								max={now}
							/>
						)}
					</form.Field>
				</div>
				{step.done && (
					<form.Field name="reason">
						{(field) => (
							<TextareaFormField
								field={field}
								label="Lý do sửa"
								required
								rows={2}
								maxLength={1000}
								description="Bước đã kiểm thì phải kiểm lại sau khi sửa. Nội dung cũ vẫn còn trong nhật ký."
							/>
						)}
					</form.Field>
				)}
			</div>
		</FormDialog>
	);
}

export function NewStepDialog({ recordId, open, onOpenChange }: DialogProps) {
	const { addStep } = useBatchRecordMutations(recordId);
	const form = useForm({
		defaultValues: { step: emptyStep() },
		validators: { onSubmit: newStepSchema },
		onSubmit: async ({ value }) => {
			try {
				await addStep.mutateAsync(toStepInput(value.step));
				toast.add({ type: "success", title: "Đã thêm bước" });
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
			className="sm:max-w-2xl"
			title="Thêm bước"
			description="Việc phát sinh của lệnh này, chưa có trong công thức."
			submitLabel="Thêm bước"
		>
			<CriterionFields form={form} path="step" noun="bước" withSection />
		</FormDialog>
	);
}
