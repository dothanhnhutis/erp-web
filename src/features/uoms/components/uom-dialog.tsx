import { useForm } from "@tanstack/react-form";
import * as z from "zod";
import type { UomDimension } from "#/api/item-api";
import type { Uom } from "#/api/uom-api";
import { DeleteAction } from "#/components/common/delete-action";
import { FormDialog } from "#/components/common/form-dialog";
import {
	CheckboxFormField,
	SelectFormField,
	TextFormField,
} from "#/components/common/form-fields";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import { dimensionAnchor, dimensionOptions } from "#/features/items/constants";
import { applyServerErrors } from "#/lib/form-errors";
import { formatNumber } from "#/lib/format";
import {
	changedFields,
	codeSchema,
	isValidDecimal,
	nameSchema,
	normalizeCode,
	normalizeDecimal,
} from "#/lib/master-data";
import { useDeleteUom, useSaveUom } from "../hooks";

export const UOM_CODE_MAX = 20;
const RATIO_LIMIT = { scale: 6, intDigits: 12 };

const schema = z
	.object({
		code: codeSchema(UOM_CODE_MAX),
		name: nameSchema(100, "tên đơn vị tính"),
		dimension: z.string().min(1, "Vui lòng chọn nhóm"),
		ratio_to_anchor: z.string(),
		is_active: z.boolean(),
	})
	.superRefine((value, ctx) => {
		if (value.dimension === "PACK") return;
		const ratio = normalizeDecimal(value.ratio_to_anchor);
		if (!ratio || !isValidDecimal(ratio, RATIO_LIMIT)) {
			ctx.addIssue({
				code: "custom",
				path: ["ratio_to_anchor"],
				message: ratio
					? "Tỉ lệ phải lớn hơn 0, tối đa 12 chữ số phần nguyên và 6 chữ số thập phân"
					: "Vui lòng nhập tỉ lệ",
			});
		}
	});

/**
 * Tạo / sửa đơn vị tính. Nhóm và tỉ lệ không đổi được sau khi tạo.
 * Đơn vị chuẩn của hệ thống: chỉ đổi được tên và bật/tắt.
 */
export function UomDialog({
	open,
	onOpenChange,
	uom,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	uom?: Uom;
}) {
	const canSave = usePermission(uom ? "ITEM_UPDATE" : "ITEM_CREATE");
	const canDelete = usePermission("ITEM_DELETE");
	const save = useSaveUom(uom?.id);
	const remove = useDeleteUom();
	const isSystem = uom?.is_system ?? false;

	const form = useForm({
		defaultValues: {
			code: uom?.code ?? "",
			name: uom?.name ?? "",
			dimension: (uom?.dimension ?? "") as string,
			ratio_to_anchor: uom?.ratio_to_anchor ?? "",
			is_active: uom?.is_active ?? true,
		},
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			const code = normalizeCode(value.code);
			const name = value.name.trim();
			try {
				if (uom) {
					const patch = changedFields(
						{
							// Đổi mã đơn vị chuẩn → 409: không gửi
							...(isSystem ? {} : { code }),
							name,
							is_active: value.is_active,
						},
						uom,
					);
					if (Object.keys(patch).length > 0) await save.mutateAsync(patch);
					toast.add({ type: "success", title: "Đã cập nhật đơn vị tính" });
				} else {
					const dimension = value.dimension as UomDimension;
					await save.mutateAsync({
						code,
						name,
						dimension,
						ratio_to_anchor:
							dimension === "PACK"
								? undefined
								: normalizeDecimal(value.ratio_to_anchor),
					});
					toast.add({ type: "success", title: "Đã tạo đơn vị tính" });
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
			title={uom ? `Đơn vị ${uom.code}` : "Thêm đơn vị tính"}
			description={
				isSystem
					? "Đơn vị chuẩn của hệ thống: chỉ đổi được tên và bật/tắt."
					: uom
						? "Nhóm và tỉ lệ không đổi được sau khi tạo."
						: undefined
			}
			readOnly={!canSave}
			submitLabel={uom ? "Lưu" : "Tạo đơn vị"}
			footerStart={
				uom &&
				canDelete && (
					<DeleteAction
						title={`Xoá đơn vị ${uom.code}?`}
						description="Đơn vị đã được hàng hoá sử dụng không xoá được; hãy tắt thay vì xoá."
						disabledReason={
							isSystem ? "Đơn vị chuẩn không xoá được" : undefined
						}
						successMessage="Đã xoá đơn vị tính"
						onDelete={() => remove.mutateAsync(uom.id)}
						onDeleted={() => onOpenChange(false)}
					/>
				)
			}
		>
			<div className="grid gap-4 sm:grid-cols-2">
				<form.Field name="code">
					{(field) => (
						<TextFormField
							field={field}
							label="Mã"
							required
							maxLength={UOM_CODE_MAX}
							normalize={(v) => v.toUpperCase()}
							placeholder="VD: KG"
							disabled={!canSave || isSystem}
						/>
					)}
				</form.Field>
				<form.Field name="name">
					{(field) => (
						<TextFormField
							field={field}
							label="Tên"
							required
							maxLength={100}
							placeholder="VD: Kilogram"
							disabled={!canSave}
						/>
					)}
				</form.Field>
			</div>
			<form.Field name="dimension">
				{(field) => (
					<SelectFormField
						field={field}
						label="Nhóm"
						required
						options={dimensionOptions}
						disabled={!canSave || !!uom}
					/>
				)}
			</form.Field>
			<form.Subscribe
				selector={(state) => state.values.dimension as UomDimension | ""}
			>
				{(dimension) =>
					dimension &&
					dimension !== "PACK" && (
						<form.Field name="ratio_to_anchor">
							{(field) => (
								<TextFormField
									field={field}
									label="Tỉ lệ"
									required
									inputMode="decimal"
									placeholder="VD: 1000"
									suffix={dimensionAnchor[dimension]}
									description={
										field.state.value &&
										isValidDecimal(field.state.value, RATIO_LIMIT)
											? `1 đơn vị này = ${formatNumber(normalizeDecimal(field.state.value))} ${dimensionAnchor[dimension]}`
											: `Số ${dimensionAnchor[dimension]} trong 1 đơn vị này.`
									}
									disabled={!canSave || !!uom}
								/>
							)}
						</form.Field>
					)
				}
			</form.Subscribe>
			{uom && (
				<form.Field name="is_active">
					{(field) => (
						<CheckboxFormField
							field={field}
							label="Đang sử dụng"
							description="Đơn vị đã tắt không chọn được khi tạo hàng hoá hoặc nhập số lượng."
							disabled={!canSave}
						/>
					)}
				</form.Field>
			)}
		</FormDialog>
	);
}
