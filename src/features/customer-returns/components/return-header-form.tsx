import { useForm } from "@tanstack/react-form";
import { useEffect } from "react";
import * as z from "zod";
import type {
	CustomerReturnDetail,
	UpdateCustomerReturnInput,
} from "#/api/customer-return-api";
import { CardForm } from "#/components/common/card-form";
import {
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import { InfoCard } from "#/components/common/info-list";
import { OutdatedNotice } from "#/components/common/outdated-notice";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardFooter,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { FieldGroup } from "#/components/ui/field";
import { Spinner } from "#/components/ui/spinner";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import { docTimeNotFuture } from "#/features/stock-docs/constants";
import { useDocBase, useDocSync } from "#/hooks/use-doc-sync";
import { applyServerErrors } from "#/lib/form-errors";
import {
	formatDateTime,
	fromDateTimeLocal,
	toDateTimeLocal,
} from "#/lib/format";
import { optionalTextSchema } from "#/lib/master-data";
import { useReturnMutations } from "../hooks";

const schema = z.object({
	returned_at: z
		.string()
		.min(1, "Vui lòng chọn thời điểm trả")
		.refine(docTimeNotFuture, "Thời điểm trả không được sau hiện tại"),
	reason: z
		.string()
		.trim()
		.min(1, "Vui lòng ghi lý do khách trả")
		.max(500, "Lý do trả tối đa 500 ký tự"),
	notes: optionalTextSchema(2000, "Ghi chú"),
});

const toValues = (ret: CustomerReturnDetail | undefined) => ({
	returned_at: toDateTimeLocal(ret?.returned_at),
	reason: ret?.reason ?? "",
	notes: ret?.notes ?? "",
});

function toPatch(
	value: ReturnType<typeof toValues>,
	ret: CustomerReturnDetail,
): UpdateCustomerReturnInput {
	const patch: UpdateCustomerReturnInput = {};
	if (value.returned_at !== toDateTimeLocal(ret.returned_at))
		patch.returned_at = fromDateTimeLocal(value.returned_at);
	const reason = value.reason.trim();
	if (reason !== ret.reason) patch.reason = reason;
	const notes = value.notes.trim();
	if (notes !== (ret.notes ?? "")) patch.notes = notes;
	return patch;
}

export function ReturnHeaderForm({
	ret,
	onDirtyChange,
}: {
	ret: CustomerReturnDetail;
	onDirtyChange: (dirty: boolean) => void;
}) {
	const editable =
		usePermission("CUSTOMER_RETURN_UPDATE") && ret.status === "DRAFT";
	const { update } = useReturnMutations(ret.id);
	const doc = useDocBase<CustomerReturnDetail, ReturnType<typeof toValues>>(
		ret,
		toValues,
	);
	const base = doc.base.doc ?? ret;

	const form = useForm({
		defaultValues: doc.base.values,
		validators: { onSubmit: schema },
		onSubmit: async ({ value, formApi }) => {
			const input = toPatch(value, base);
			if (Object.keys(input).length === 0) {
				formApi.reset(doc.rebase(base));
				return;
			}
			try {
				const { data } = await update.mutateAsync({
					revision: base.revision,
					input,
				});
				formApi.reset(doc.rebase(data));
				toast.add({ type: "success", title: "Đã cập nhật phiếu" });
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});
	const { isDirty, outdated, loadLatest } = useDocSync(form, ret, doc);
	useEffect(() => onDirtyChange(isDirty), [isDirty, onDirtyChange]);

	if (!editable)
		return (
			<InfoCard
				title="Thông tin phiếu"
				items={[
					{ label: "Thời điểm trả", value: formatDateTime(ret.returned_at) },
					{ label: "Lý do khách trả", value: ret.reason, wide: true },
					{ label: "Ghi chú", value: ret.notes, wide: true },
				]}
			/>
		);

	return (
		<Card>
			<CardHeader>
				<CardTitle>Thông tin phiếu</CardTitle>
			</CardHeader>
			<CardForm onSubmit={() => form.handleSubmit()}>
				<CardContent>
					<FieldGroup>
						{outdated && (
							<OutdatedNotice
								updatedAt={ret.updated_at}
								onLoadLatest={loadLatest}
							/>
						)}
						<div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
							<form.Field name="returned_at">
								{(field) => (
									<TextFormField
										field={field}
										label="Thời điểm trả"
										type="datetime-local"
										required
									/>
								)}
							</form.Field>
							<form.Field name="reason">
								{(field) => (
									<TextFormField
										field={field}
										label="Lý do khách trả"
										required
										maxLength={500}
									/>
								)}
							</form.Field>
						</div>
						<form.Field name="notes">
							{(field) => (
								<TextareaFormField
									field={field}
									label="Ghi chú"
									maxLength={2000}
								/>
							)}
						</form.Field>
					</FieldGroup>
				</CardContent>
				<CardFooter className="justify-end gap-2">
					<form.Subscribe
						selector={(s) => [s.isDirty, s.isSubmitting] as const}
					>
						{([dirty, isSubmitting]) => (
							<>
								<Button
									variant="outline"
									disabled={!dirty || isSubmitting}
									onClick={() => form.reset()}
								>
									Hoàn tác
								</Button>
								<Button
									type="submit"
									disabled={!dirty || isSubmitting || outdated}
								>
									{isSubmitting && <Spinner />}
									Lưu thay đổi
								</Button>
							</>
						)}
					</form.Subscribe>
				</CardFooter>
			</CardForm>
		</Card>
	);
}
