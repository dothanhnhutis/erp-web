import { useForm } from "@tanstack/react-form";
import { useNavigate } from "@tanstack/react-router";
import * as z from "zod";
import type {
	StockOpeningDetail,
	UpdateStockOpeningInput,
} from "#/api/stock-opening-api";
import {
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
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
import { applyServerErrors } from "#/lib/form-errors";
import { todayVN } from "#/lib/format";
import { optionalTextSchema } from "#/lib/master-data";
import { useCreateOpening, useOpeningMutations } from "../hooks";

const schema = z.object({
	opening_date: z
		.string()
		.min(1, "Vui lòng chọn ngày chốt tồn")
		.refine((v) => v <= todayVN(), "Ngày chốt tồn không được sau hôm nay"),
	notes: optionalTextSchema(2000, "Ghi chú"),
});

/**
 * Phần đầu phiếu tồn đầu kỳ. Không có `opening` = tạo phiếu nháp (dòng thêm ở trang chi tiết).
 * Chỉ phiếu nháp sửa được.
 */
export function OpeningHeaderForm({
	opening,
}: {
	opening?: StockOpeningDetail;
}) {
	const navigate = useNavigate();
	const canSave = usePermission(
		opening ? "STOCK_OPENING_UPDATE" : "STOCK_OPENING_CREATE",
	);
	const create = useCreateOpening();
	const { update } = useOpeningMutations(opening?.id ?? "");
	const editable = canSave && (!opening || opening.status === "DRAFT");

	const form = useForm({
		defaultValues: {
			opening_date: opening?.opening_date ?? todayVN(),
			notes: opening?.notes ?? "",
		},
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			const notes = value.notes.trim();
			try {
				if (!opening) {
					const { data } = await create.mutateAsync({
						opening_date: value.opening_date,
						notes: notes || null,
					});
					toast.add({
						type: "success",
						title: `Đã tạo phiếu ${data.opening_number}`,
						description: "Thêm các dòng tồn rồi ghi sổ phiếu.",
					});
					await navigate({
						to: "/stock-openings/$openingId",
						params: { openingId: data.id },
						replace: true,
					});
					return;
				}
				const patch: UpdateStockOpeningInput = {};
				if (value.opening_date !== opening.opening_date)
					patch.opening_date = value.opening_date;
				if (notes !== (opening.notes ?? "")) patch.notes = notes;
				if (Object.keys(patch).length === 0) return;
				await update.mutateAsync(patch);
				toast.add({ type: "success", title: "Đã cập nhật phiếu" });
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});

	return (
		<Card>
			<CardHeader>
				<CardTitle>Thông tin phiếu</CardTitle>
				<CardDescription>
					Tồn đầu kỳ ghi nhận hàng đang có trong kho khi bắt đầu dùng hệ thống.
					Biến động được ghi vào đầu ngày chốt tồn.
				</CardDescription>
			</CardHeader>
			<form
				onSubmit={(e) => {
					e.preventDefault();
					e.stopPropagation();
					form.handleSubmit();
				}}
			>
				<CardContent>
					<FieldGroup>
						<form.Field name="opening_date">
							{(field) => (
								<TextFormField
									field={field}
									label="Ngày chốt tồn"
									type="date"
									required
									disabled={!editable}
									className="sm:max-w-60"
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
									{opening && (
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
										disabled={(!!opening && !isDirty) || isSubmitting}
									>
										{isSubmitting && <Spinner />}
										{opening ? "Lưu thay đổi" : "Tạo phiếu nháp"}
									</Button>
								</>
							)}
						</form.Subscribe>
					</CardFooter>
				)}
			</form>
		</Card>
	);
}
