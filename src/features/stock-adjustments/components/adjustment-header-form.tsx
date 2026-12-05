import { useForm } from "@tanstack/react-form";
import { useNavigate } from "@tanstack/react-router";
import * as z from "zod";
import type {
	StockAdjustmentDetail,
	UpdateStockAdjustmentInput,
} from "#/api/stock-adjustment-api";
import type { AdjustmentReason } from "#/api/stock-types";
import { CardForm } from "#/components/common/card-form";
import {
	SelectFormField,
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import { InfoCard } from "#/components/common/info-list";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { FieldGroup } from "#/components/ui/field";
import { Spinner } from "#/components/ui/spinner";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import {
	adjustmentReasonLabels,
	adjustmentReasonOptions,
	adjustmentSignOk,
	docTimeNotFuture,
} from "#/features/stock-docs/constants";
import { applyServerErrors } from "#/lib/form-errors";
import {
	formatDateTime,
	fromDateTimeLocal,
	toDateTimeLocal,
} from "#/lib/format";
import { optionalTextSchema } from "#/lib/master-data";
import { useAdjustmentMutations, useCreateAdjustment } from "../hooks";

/**
 * Phần đầu phiếu điều chỉnh tồn. Không có `adjustment` = tạo phiếu nháp rồi chuyển sang trang
 * chi tiết (`addLotId`: mở sẵn dialog thêm dòng cho lô đó; `defaultReason`: lý do chọn sẵn).
 * Đổi lý do → mọi dòng phải hợp chiều.
 */
export function AdjustmentHeaderForm({
	adjustment,
	addLotId,
	defaultReason,
}: {
	adjustment?: StockAdjustmentDetail;
	addLotId?: string;
	defaultReason?: AdjustmentReason;
}) {
	const navigate = useNavigate();
	const canSave = usePermission(
		adjustment ? "STOCK_ADJUSTMENT_UPDATE" : "STOCK_ADJUSTMENT_CREATE",
	);
	const create = useCreateAdjustment();
	const { update } = useAdjustmentMutations(adjustment?.id ?? "");
	const editable = canSave && (!adjustment || adjustment.status === "DRAFT");

	const schema = z
		.object({
			adjusted_at: z
				.string()
				.refine((v) => !adjustment || !!v, "Vui lòng chọn thời điểm điều chỉnh")
				.refine(
					docTimeNotFuture,
					"Thời điểm điều chỉnh không được sau hiện tại",
				),
			reason_code: z.string().min(1, "Vui lòng chọn lý do"),
			reason: optionalTextSchema(255, "Diễn giải"),
			notes: optionalTextSchema(2000, "Ghi chú"),
		})
		.superRefine((v, ctx) => {
			const code = v.reason_code as AdjustmentReason;
			const wrong = (adjustment?.lines ?? []).filter(
				(l) => !adjustmentSignOk(code, Number(l.qty_delta_base)),
			);
			if (code && wrong.length > 0)
				ctx.addIssue({
					code: "custom",
					path: ["reason_code"],
					message: `Lý do "${adjustmentReasonLabels[code]}" không hợp chiều của dòng ${wrong.map((l) => l.line_no).join(", ")} — sửa / xoá các dòng đó trước`,
				});
		});

	const form = useForm({
		defaultValues: {
			adjusted_at: toDateTimeLocal(adjustment?.adjusted_at),
			reason_code: (adjustment?.reason_code ?? defaultReason ?? "") as string,
			reason: adjustment?.reason ?? "",
			notes: adjustment?.notes ?? "",
		},
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			const reasonCode = value.reason_code as AdjustmentReason;
			const reason = value.reason.trim();
			const notes = value.notes.trim();
			try {
				if (!adjustment) {
					const { data } = await create.mutateAsync({
						adjusted_at: fromDateTimeLocal(value.adjusted_at),
						reason_code: reasonCode,
						reason: reason || null,
						notes: notes || null,
					});
					toast.add({
						type: "success",
						title: `Đã tạo phiếu ${data.adjustment_number}`,
						description: "Thêm các dòng điều chỉnh rồi ghi sổ phiếu.",
					});
					await navigate({
						to: "/stock-adjustments/$adjustmentId",
						params: { adjustmentId: data.id },
						search: { add_lot: addLotId },
						replace: true,
					});
					return;
				}
				const patch: UpdateStockAdjustmentInput = {};
				if (value.adjusted_at !== toDateTimeLocal(adjustment.adjusted_at))
					patch.adjusted_at = fromDateTimeLocal(value.adjusted_at);
				if (reasonCode !== adjustment.reason_code)
					patch.reason_code = reasonCode;
				if (reason !== (adjustment.reason ?? "")) patch.reason = reason;
				if (notes !== (adjustment.notes ?? "")) patch.notes = notes;
				if (Object.keys(patch).length === 0) return;
				await update.mutateAsync(patch);
				toast.add({ type: "success", title: "Đã cập nhật phiếu" });
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});

	// Không sửa được (đã ghi sổ / đã huỷ / không có quyền): xem gọn, không hiện form khoá
	if (adjustment && !editable)
		return (
			<InfoCard
				title="Thông tin phiếu"
				items={[
					{
						label: "Lý do",
						value: adjustmentReasonLabels[adjustment.reason_code],
					},
					{
						label: "Thời điểm điều chỉnh",
						value: formatDateTime(adjustment.adjusted_at),
					},
					{ label: "Diễn giải", value: adjustment.reason, wide: true },
					{ label: "Ghi chú", value: adjustment.notes, wide: true },
				]}
			/>
		);

	return (
		<Card>
			<CardHeader>
				<CardTitle>Thông tin phiếu</CardTitle>
				<CardDescription>
					Điều chỉnh tồn ngoài chứng từ (hỏng, mất, hết hạn, tìm thấy...). Lý do
					quyết định chiều: hỏng / mất / hết hạn chỉ giảm, tìm thấy chỉ tăng,
					khác thì tăng hoặc giảm.
				</CardDescription>
			</CardHeader>
			<CardForm onSubmit={() => form.handleSubmit()}>
				<CardContent>
					<FieldGroup>
						<div className="grid gap-4 sm:grid-cols-2">
							<form.Field name="reason_code">
								{(field) => (
									<SelectFormField
										field={field}
										label="Lý do"
										required
										options={adjustmentReasonOptions}
										disabled={!editable}
									/>
								)}
							</form.Field>
							<form.Field name="adjusted_at">
								{(field) => (
									<TextFormField
										field={field}
										label="Thời điểm điều chỉnh"
										type="datetime-local"
										required={!!adjustment}
										disabled={!editable}
										description={
											adjustment ? undefined : "Bỏ trống = lúc tạo phiếu."
										}
									/>
								)}
							</form.Field>
						</div>
						<form.Field name="reason">
							{(field) => (
								<TextFormField
									field={field}
									label="Diễn giải"
									maxLength={255}
									disabled={!editable}
									placeholder="vd Thùng bị rách khi bốc xếp"
								/>
							)}
						</form.Field>
						<form.Field name="notes">
							{(field) => (
								<TextareaFormField
									field={field}
									label="Ghi chú"
									maxLength={2000}
									disabled={!editable}
								/>
							)}
						</form.Field>
					</FieldGroup>
				</CardContent>
				{editable && (
					<CardFooter className="justify-end gap-2">
						<form.Subscribe
							selector={(s) => [s.isDirty, s.isSubmitting] as const}
						>
							{([isDirty, isSubmitting]) => (
								<>
									{adjustment && (
										<Button
											variant="outline"
											disabled={!isDirty || isSubmitting}
											onClick={() => form.reset()}
										>
											Hoàn tác
										</Button>
									)}
									<Button
										type="submit"
										disabled={(!!adjustment && !isDirty) || isSubmitting}
									>
										{isSubmitting && <Spinner />}
										{adjustment ? "Lưu thay đổi" : "Tạo phiếu nháp"}
									</Button>
								</>
							)}
						</form.Subscribe>
					</CardFooter>
				)}
			</CardForm>
		</Card>
	);
}
