import { useForm, useStore } from "@tanstack/react-form";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import type { ItemSpecDetail } from "#/api/quality-api";
import { FormField, TextareaFormField } from "#/components/common/form-fields";
import { OutdatedNotice } from "#/components/common/outdated-notice";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { Spinner } from "#/components/ui/spinner";
import { toast } from "#/components/ui/toast";
import { ItemCombobox } from "#/features/items/components/item-combobox";
import { applyServerErrors } from "#/lib/form-errors";
import { useCreateSpec, useSpecMutations } from "../hooks";
import {
	emptyCriterion,
	MAX_CRITERIA,
	newSpecFormSchema,
	specFormSchema,
	toSpecInput,
	toSpecValues,
} from "../spec-form";
import { CriteriaFields } from "./criteria-fields";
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
					<CriteriaFields
						form={form}
						noun="chỉ tiêu"
						max={MAX_CRITERIA}
						empty="Chưa có chỉ tiêu. Phải có ít nhất một chỉ tiêu mới gửi duyệt được."
						newRow={(last) => emptyCriterion(last?.kind)}
					/>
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
