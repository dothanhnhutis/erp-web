import { useForm, useStore } from "@tanstack/react-form";
import { useNavigate } from "@tanstack/react-router";
import { PlusIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import type { ItemSpecDetail } from "#/api/quality-api";
import { DragHandle } from "#/components/common/drag-handle";
import { useDragSort } from "#/components/common/drag-sort";
import {
	CellInput,
	FormField,
	SelectFormField,
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import { OutdatedNotice } from "#/components/common/outdated-notice";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { FieldLabel } from "#/components/ui/field";
import { Spinner } from "#/components/ui/spinner";
import { toast } from "#/components/ui/toast";
import { ItemCombobox } from "#/features/items/components/item-combobox";
import { applyServerErrors } from "#/lib/form-errors";
import { cn } from "#/lib/utils";
import { criterionKindOptions } from "../constants";
import { useCreateSpec, useSpecMutations } from "../hooks";
import {
	emptyCriterion,
	MAX_CRITERIA,
	newSpecFormSchema,
	specFormSchema,
	toSpecInput,
	toSpecValues,
} from "../spec-form";
import { useDirtyGuard } from "./use-doc-form";

function useSpecForm(spec: ItemSpecDetail | undefined) {
	const navigate = useNavigate();
	const create = useCreateSpec();
	const { update } = useSpecMutations(spec?.id ?? "");
	const [base, setBase] = useState(() => ({
		revision: spec?.revision ?? 0,
		values: toSpecValues(spec),
	}));
	const rebase = (next: ItemSpecDetail) => {
		const values = toSpecValues(next);
		setBase({ revision: next.revision, values });
		return values;
	};
	const form = useForm({
		defaultValues: base.values,
		validators: { onSubmit: spec ? specFormSchema : newSpecFormSchema },
		onSubmit: async ({ value, formApi }) => {
			const input = toSpecInput(value);
			try {
				if (spec) {
					const { data } = await update.mutateAsync({
						revision: base.revision,
						input,
					});
					formApi.reset(rebase(data));
					toast.add({ type: "success", title: "Đã lưu tiêu chuẩn" });
					return;
				}
				const { data } = await create.mutateAsync({
					itemId: value.item?.id ?? "",
					input,
				});
				formApi.reset(value);
				toast.add({
					type: "success",
					title: `Đã lập tiêu chuẩn ${data.item.code} v${data.version}`,
					description: "Kiểm tra lại rồi gửi duyệt.",
				});
				await navigate({
					to: "/item-specs/$specId",
					params: { specId: data.id },
					replace: true,
				});
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});
	const loadLatest = () => {
		if (spec) form.reset(rebase(spec));
	};
	return { form, revision: base.revision, loadLatest };
}

type SpecForm = ReturnType<typeof useSpecForm>["form"];

export function SpecEditor({
	spec,
	onDirtyChange,
}: {
	spec?: ItemSpecDetail;
	onDirtyChange?: (dirty: boolean) => void;
}) {
	const { form, revision, loadLatest } = useSpecForm(spec);
	const isDirty = useDirtyGuard(form, onDirtyChange);
	const isSubmitting = useStore(form.store, (s) => s.isSubmitting);
	const outdated = !!spec && !isSubmitting && spec.revision > revision;
	const sort = useDragSort((from, to) =>
		form.moveFieldValues("criteria", from, to),
	);

	return (
		<form
			className="space-y-6"
			onSubmit={(e) => {
				e.preventDefault();
				e.stopPropagation();
				form.handleSubmit();
			}}
		>
			{spec && outdated && (
				<OutdatedNotice updatedAt={spec.updated_at} onLoadLatest={loadLatest} />
			)}
			<Card>
				<CardHeader>
					<CardTitle>Thông tin chung</CardTitle>
				</CardHeader>
				<CardContent className="space-y-4">
					{!spec && (
						<form.Field name="item">
							{(field) => (
								<FormField field={field} label="Hàng hoá" required>
									<ItemCombobox
										id={field.name}
										value={field.state.value}
										onChange={field.handleChange}
										filter={{ is_stock_tracked: true }}
										isItemDisabled={(item) => item.is_lot_managed === false}
										invalid={field.state.meta.errors.length > 0}
									/>
								</FormField>
							)}
						</form.Field>
					)}
					<form.Field name="sampling">
						{(field) => (
							<TextareaFormField
								field={field}
								label="Cách lấy mẫu"
								rows={2}
								maxLength={1000}
								placeholder="Vd: lấy √n + 1 thùng, mỗi thùng 50 g, trộn đều"
							/>
						)}
					</form.Field>
					<form.Field name="notes">
						{(field) => (
							<TextareaFormField
								field={field}
								label="Ghi chú"
								rows={2}
								maxLength={2000}
							/>
						)}
					</form.Field>
				</CardContent>
			</Card>

			<Card>
				<CardHeader>
					<CardTitle>Chỉ tiêu</CardTitle>
					<CardDescription>
						Chỉ tiêu đo được: hệ thống tự kết luận theo giới hạn. Chỉ tiêu quan
						sát: người kiểm tự kết luận.
					</CardDescription>
				</CardHeader>
				<CardContent className="space-y-4">
					<form.Field name="criteria" mode="array">
						{(list) => (
							<>
								{list.state.value.length === 0 && (
									<p className="text-sm text-muted-foreground">
										Chưa có chỉ tiêu. Phải có ít nhất một chỉ tiêu mới gửi duyệt
										được.
									</p>
								)}
								{list.state.value.map((c, i) => (
									<div
										key={c.key}
										{...sort.itemProps(i)}
										className={cn(
											"space-y-3 rounded-2xl border p-3",
											sort.state(i).target && "border-primary",
										)}
									>
										<div className="flex items-center justify-between gap-2">
											<div className="flex items-center gap-1 text-sm font-medium">
												<DragHandle
													label={`Kéo để đổi thứ tự chỉ tiêu ${i + 1}`}
													{...sort.handleProps(i)}
												/>
												Chỉ tiêu {i + 1}
											</div>
											<Button
												type="button"
												variant="ghost"
												size="icon-sm"
												aria-label={`Xoá chỉ tiêu ${i + 1}`}
												onClick={() => list.removeValue(i)}
											>
												<Trash2Icon />
											</Button>
										</div>
										<CriterionFields form={form} index={i} />
									</div>
								))}
								<Button
									type="button"
									variant="outline"
									disabled={list.state.value.length >= MAX_CRITERIA}
									onClick={() =>
										list.pushValue(
											emptyCriterion(list.state.value.at(-1)?.kind),
										)
									}
								>
									<PlusIcon />
									Thêm chỉ tiêu
								</Button>
							</>
						)}
					</form.Field>
				</CardContent>
			</Card>

			<div className="flex justify-end">
				<Button type="submit" disabled={isSubmitting || (!!spec && !isDirty)}>
					{isSubmitting && <Spinner />}
					{spec ? "Lưu tiêu chuẩn" : "Tạo bản nháp"}
				</Button>
			</div>
		</form>
	);
}

function CriterionFields({ form, index }: { form: SpecForm; index: number }) {
	const kind = useStore(form.store, (s) => s.values.criteria[index]?.kind);
	return (
		<div className="grid gap-3 sm:grid-cols-6">
			<form.Field name={`criteria[${index}].name`}>
				{(field) => (
					<TextFormField
						className="sm:col-span-3"
						field={field}
						label="Tên chỉ tiêu"
						required
						maxLength={255}
						placeholder="Vd: pH, Độ nhớt, Màu sắc"
					/>
				)}
			</form.Field>
			<form.Field name={`criteria[${index}].method`}>
				{(field) => (
					<TextFormField
						className="sm:col-span-3"
						field={field}
						label="Phương pháp thử"
						maxLength={255}
						placeholder="Vd: Máy đo pH, 25 °C"
					/>
				)}
			</form.Field>
			<form.Field name={`criteria[${index}].kind`}>
				{(field) => (
					<SelectFormField
						className="sm:col-span-2"
						field={field}
						label="Kiểu"
						options={criterionKindOptions}
					/>
				)}
			</form.Field>
			{kind === "NUMERIC" ? (
				<>
					<div className="space-y-2 sm:col-span-3">
						<FieldLabel htmlFor={`criteria[${index}].min_value`}>
							Giới hạn (từ – đến)
						</FieldLabel>
						<div className="flex items-start gap-2">
							<form.Field name={`criteria[${index}].min_value`}>
								{(field) => (
									<CellInput
										field={field}
										className="min-w-0 flex-1 space-y-1"
										inputMode="decimal"
										placeholder="Từ"
										aria-label={`Giới hạn dưới chỉ tiêu ${index + 1}`}
									/>
								)}
							</form.Field>
							<form.Field name={`criteria[${index}].max_value`}>
								{(field) => (
									<CellInput
										field={field}
										className="min-w-0 flex-1 space-y-1"
										inputMode="decimal"
										placeholder="Đến"
										aria-label={`Giới hạn trên chỉ tiêu ${index + 1}`}
									/>
								)}
							</form.Field>
						</div>
					</div>
					<form.Field name={`criteria[${index}].unit`}>
						{(field) => (
							<TextFormField
								className="sm:col-span-1"
								field={field}
								label="Đơn vị"
								maxLength={50}
								placeholder="%, cP"
							/>
						)}
					</form.Field>
				</>
			) : (
				<form.Field name={`criteria[${index}].expected`}>
					{(field) => (
						<TextFormField
							className="sm:col-span-4"
							field={field}
							label="Yêu cầu"
							required
							maxLength={500}
							placeholder="Vd: Chất lỏng trong, không màu"
						/>
					)}
				</form.Field>
			)}
		</div>
	);
}
