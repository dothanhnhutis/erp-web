import { useForm } from "@tanstack/react-form";
import { useNavigate } from "@tanstack/react-router";
import * as z from "zod";
import type { Item, UpdateItemInput } from "#/api/item-api";
import type { Uom } from "#/api/uom-api";
import type { ItemType } from "#/api/vendor-api";
import {
	CheckboxFormField,
	SelectFormField,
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
import {
	Field,
	FieldDescription,
	FieldError,
	FieldGroup,
	FieldLabel,
} from "#/components/ui/field";
import { Input } from "#/components/ui/input";
import { Spinner } from "#/components/ui/spinner";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import { UomCombobox } from "#/features/uoms/components/uom-combobox";
import { applyServerErrors, toFieldErrors } from "#/lib/form-errors";
import {
	changedFields,
	codeSchema,
	nameSchema,
	normalizeCode,
	optionalDecimalSchema,
	optionalIntSchema,
	optionalTextSchema,
	sameDecimal,
	toOptionalDecimal,
	toOptionalInt,
} from "#/lib/master-data";
import { ITEM_CODE_MAX, itemTypeOptions } from "../constants";
import { useCreateItem, useUpdateItem } from "../hooks";

const STOCK_LEVEL = { scale: 6, intDigits: 12 };

const schema = z.object({
	code: codeSchema(ITEM_CODE_MAX),
	name: nameSchema(255, "tên hàng hoá"),
	alias: optionalTextSchema(255, "Tên gọi khác"),
	item_type: z.string().min(1, "Vui lòng chọn loại hàng"),
	base_uom: z.custom<Uom | null>(),
	is_stock_tracked: z.boolean(),
	is_lot_managed: z.boolean(),
	requires_qc: z.boolean(),
	min_stock_qty_base: optionalDecimalSchema(
		STOCK_LEVEL,
		"Tồn tối thiểu phải lớn hơn 0, tối đa 12 chữ số phần nguyên và 6 chữ số thập phân",
	),
	reorder_qty_base: optionalDecimalSchema(
		STOCK_LEVEL,
		"Lượng đặt gợi ý phải lớn hơn 0, tối đa 12 chữ số phần nguyên và 6 chữ số thập phân",
	),
	expiry_warning_days: optionalIntSchema(1, 3650, "Số ngày phải từ 1 đến 3650"),
	shelf_life_months: optionalIntSchema(1, 600, "Số tháng phải từ 1 đến 600"),
	is_active: z.boolean(),
});

/**
 * Tạo (`item` vắng mặt) / sửa thông tin hàng hoá.
 * Đơn vị chính và "quản lý tồn kho" không đổi được sau khi tạo.
 */
export function ItemForm({ item }: { item?: Item }) {
	const navigate = useNavigate();
	const canSave = usePermission(item ? "ITEM_UPDATE" : "ITEM_CREATE");
	const create = useCreateItem();
	const update = useUpdateItem(item?.id ?? "");
	const readOnly = !canSave;

	const form = useForm({
		defaultValues: {
			code: item?.code ?? "",
			name: item?.name ?? "",
			alias: item?.alias ?? "",
			item_type: (item?.item_type ?? "") as string,
			base_uom: null as Uom | null,
			is_stock_tracked: item?.is_stock_tracked ?? true,
			is_lot_managed: item?.is_lot_managed ?? true,
			requires_qc: item?.requires_qc ?? true,
			min_stock_qty_base: item?.min_stock_qty_base ?? "",
			reorder_qty_base: item?.reorder_qty_base ?? "",
			expiry_warning_days: item?.expiry_warning_days?.toString() ?? "",
			shelf_life_months: item?.shelf_life_months?.toString() ?? "",
			is_active: item?.is_active ?? true,
		},
		validators: {
			onSubmit: item
				? schema
				: schema.refine((v) => !!v.base_uom, {
						path: ["base_uom"],
						message: "Vui lòng chọn đơn vị chính",
					}),
		},
		onSubmit: async ({ value }) => {
			const tracked = value.is_stock_tracked;
			const common = {
				code: normalizeCode(value.code),
				name: value.name.trim(),
				item_type: value.item_type as ItemType,
				// Hàng không quản lý tồn kho: không lô, không QC, không mức tồn / hạn dùng
				is_lot_managed: tracked && value.is_lot_managed,
				requires_qc: tracked && value.requires_qc,
			};
			const levels = {
				min_stock_qty_base: tracked
					? toOptionalDecimal(value.min_stock_qty_base)
					: undefined,
				reorder_qty_base: tracked
					? toOptionalDecimal(value.reorder_qty_base)
					: undefined,
				expiry_warning_days: tracked
					? toOptionalInt(value.expiry_warning_days)
					: undefined,
				shelf_life_months: tracked
					? toOptionalInt(value.shelf_life_months)
					: undefined,
			};
			try {
				if (!item) {
					const { data } = await create.mutateAsync({
						...common,
						alias: value.alias.trim() || undefined,
						base_uom_id: (value.base_uom as Uom).id,
						is_stock_tracked: tracked,
						...levels,
					});
					toast.add({ type: "success", title: "Đã tạo hàng hoá" });
					await navigate({
						to: "/items/$itemId",
						params: { itemId: data.id },
						replace: true,
					});
					return;
				}

				const patch: UpdateItemInput = changedFields(
					{ ...common, alias: value.alias.trim(), is_active: value.is_active },
					item,
				);
				// Số: `null` = xoá giá trị
				if (!sameDecimal(levels.min_stock_qty_base, item.min_stock_qty_base))
					patch.min_stock_qty_base = levels.min_stock_qty_base ?? null;
				if (!sameDecimal(levels.reorder_qty_base, item.reorder_qty_base))
					patch.reorder_qty_base = levels.reorder_qty_base ?? null;
				if ((levels.expiry_warning_days ?? null) !== item.expiry_warning_days)
					patch.expiry_warning_days = levels.expiry_warning_days ?? null;
				if ((levels.shelf_life_months ?? null) !== item.shelf_life_months)
					patch.shelf_life_months = levels.shelf_life_months ?? null;
				if (Object.keys(patch).length === 0) return;

				await update.mutateAsync(patch);
				toast.add({ type: "success", title: "Đã cập nhật hàng hoá" });
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});

	return (
		<form
			className="space-y-6"
			onSubmit={(e) => {
				e.preventDefault();
				e.stopPropagation();
				form.handleSubmit();
			}}
		>
			<Card>
				<CardHeader>
					<CardTitle>Thông tin chung</CardTitle>
				</CardHeader>
				<CardContent>
					<FieldGroup>
						<div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
							<form.Field name="code">
								{(field) => (
									<TextFormField
										field={field}
										label="Mã hàng"
										required
										maxLength={ITEM_CODE_MAX}
										normalize={(v) => v.toUpperCase()}
										disabled={readOnly}
									/>
								)}
							</form.Field>
							<form.Field name="name">
								{(field) => (
									<TextFormField
										field={field}
										label="Tên hàng"
										required
										maxLength={255}
										disabled={readOnly}
									/>
								)}
							</form.Field>
						</div>
						<form.Field name="alias">
							{(field) => (
								<TextFormField
									field={field}
									label="Tên gọi khác"
									description="Tên thương mại, tên INCI... Dùng khi tìm kiếm."
									maxLength={255}
									disabled={readOnly}
								/>
							)}
						</form.Field>
						<div className="grid gap-4 sm:grid-cols-2">
							<form.Field name="item_type">
								{(field) => (
									<SelectFormField
										field={field}
										label="Loại hàng"
										required
										options={itemTypeOptions}
										disabled={readOnly}
									/>
								)}
							</form.Field>
							{item ? (
								<Field>
									<FieldLabel>Đơn vị chính</FieldLabel>
									<Input
										value={`${item.base_uom.code} — ${item.base_uom.name}`}
										disabled
									/>
									<FieldDescription>
										Không đổi được: tồn kho và chứng từ lưu theo đơn vị này.
									</FieldDescription>
								</Field>
							) : (
								<form.Field name="base_uom">
									{(field) => (
										<Field data-invalid={field.state.meta.errors.length > 0}>
											<FieldLabel htmlFor={field.name}>
												Đơn vị chính<span className="text-destructive">*</span>
											</FieldLabel>
											<UomCombobox
												id={field.name}
												value={field.state.value}
												onChange={field.handleChange}
												invalid={field.state.meta.errors.length > 0}
											/>
											<FieldDescription>
												Không đổi được sau khi tạo. Tồn kho và chứng từ lưu theo
												đơn vị này.
											</FieldDescription>
											<FieldError
												errors={toFieldErrors(field.state.meta.errors)}
											/>
										</Field>
									)}
								</form.Field>
							)}
						</div>
					</FieldGroup>
				</CardContent>
			</Card>

			<Card>
				<CardHeader>
					<CardTitle>Quản lý kho</CardTitle>
					<CardDescription>
						Lô, kiểm nhập (QC), mức tồn và hạn dùng.
					</CardDescription>
				</CardHeader>
				<CardContent>
					<FieldGroup>
						<form.Field
							name="is_stock_tracked"
							listeners={{
								onChange: ({ value }) => {
									if (!value) {
										form.setFieldValue("is_lot_managed", false);
										form.setFieldValue("requires_qc", false);
									}
								},
							}}
						>
							{(field) => (
								<CheckboxFormField
									field={field}
									label="Quản lý tồn kho"
									description={
										item
											? "Không đổi được sau khi tạo."
											: "Bỏ chọn cho hàng không nhập kho (vd nước RO tự sản xuất): không theo lô, không kiểm nhập, không mua được. Không đổi được sau khi tạo."
									}
									disabled={readOnly || !!item}
								/>
							)}
						</form.Field>
						<form.Subscribe selector={(s) => s.values.is_stock_tracked}>
							{(tracked) => (
								<>
									<div className="grid gap-4 sm:grid-cols-2">
										<form.Field name="is_lot_managed">
											{(field) => (
												<CheckboxFormField
													field={field}
													label="Quản lý theo lô"
													description="Mỗi lần nhập tạo lô riêng, theo dõi hạn dùng."
													disabled={readOnly || !tracked}
												/>
											)}
										</form.Field>
										<form.Field name="requires_qc">
											{(field) => (
												<CheckboxFormField
													field={field}
													label="Kiểm nhập (QC)"
													description="Hàng mới nhập ở trạng thái chờ QC, chỉ xuất được sau khi duyệt."
													disabled={readOnly || !tracked}
												/>
											)}
										</form.Field>
									</div>
									{tracked && (
										<div className="grid gap-4 sm:grid-cols-2">
											<form.Field name="min_stock_qty_base">
												{(field) => (
													<TextFormField
														field={field}
														label="Tồn tối thiểu"
														description="Dưới mức này sẽ có cảnh báo."
														inputMode="decimal"
														suffix={item?.base_uom.code}
														disabled={readOnly}
													/>
												)}
											</form.Field>
											<form.Field name="reorder_qty_base">
												{(field) => (
													<TextFormField
														field={field}
														label="Lượng đặt gợi ý"
														inputMode="decimal"
														suffix={item?.base_uom.code}
														disabled={readOnly}
													/>
												)}
											</form.Field>
											<form.Field name="shelf_life_months">
												{(field) => (
													<TextFormField
														field={field}
														label="Hạn dùng"
														description="Tính từ ngày sản xuất."
														inputMode="numeric"
														suffix="tháng"
														disabled={readOnly}
													/>
												)}
											</form.Field>
											<form.Field name="expiry_warning_days">
												{(field) => (
													<TextFormField
														field={field}
														label="Cảnh báo trước hạn"
														description="Cảnh báo lô sắp hết hạn trước bao nhiêu ngày."
														inputMode="numeric"
														suffix="ngày"
														disabled={readOnly}
													/>
												)}
											</form.Field>
										</div>
									)}
								</>
							)}
						</form.Subscribe>
						{item && (
							<form.Field name="is_active">
								{(field) => (
									<CheckboxFormField
										field={field}
										label="Đang sử dụng"
										description="Hàng đã tắt không chọn được khi lập phiếu mới."
										disabled={readOnly}
									/>
								)}
							</form.Field>
						)}
					</FieldGroup>
				</CardContent>
				{canSave && (
					<CardFooter className="justify-end gap-2">
						<form.Subscribe
							selector={(s) => [s.isDirty, s.isSubmitting] as const}
						>
							{([isDirty, isSubmitting]) => (
								<>
									{item && (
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
										disabled={(!!item && !isDirty) || isSubmitting}
									>
										{isSubmitting && <Spinner />}
										{item ? "Lưu thay đổi" : "Tạo hàng hoá"}
									</Button>
								</>
							)}
						</form.Subscribe>
					</CardFooter>
				)}
			</Card>
		</form>
	);
}
