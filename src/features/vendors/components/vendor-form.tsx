import { useForm } from "@tanstack/react-form";
import * as z from "zod";
import type { Vendor } from "#/api/vendor-api";
import {
	CheckboxFormField,
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import { toast } from "#/components/ui/toast";
import { applyServerErrors } from "#/lib/form-errors";
import {
	changedFields,
	codeSchema,
	nameSchema,
	normalizeCode,
	optionalTextSchema,
} from "#/lib/master-data";
import { useCreateVendor, useUpdateVendor } from "../hooks";

export const VENDOR_CODE_MAX = 50;

const schema = z.object({
	code: codeSchema(VENDOR_CODE_MAX),
	name: nameSchema(255, "tên nhà cung cấp"),
	alias: optionalTextSchema(255, "Tên gọi khác"),
	tax_code: optionalTextSchema(50, "Mã số thuế"),
	address: optionalTextSchema(255, "Địa chỉ"),
	phone: optionalTextSchema(50, "Số điện thoại"),
	email: z
		.string()
		.max(255, "Email tối đa 255 ký tự")
		.refine(
			(v) => !v.trim() || z.email().safeParse(v.trim()).success,
			"Email không hợp lệ",
		),
	notes: optionalTextSchema(2000, "Ghi chú"),
	is_active: z.boolean(),
});

const TEXT_FIELDS = [
	"alias",
	"tax_code",
	"address",
	"phone",
	"email",
	"notes",
] as const;

/**
 * Form NCC dùng cho cả dialog tạo mới và thẻ thông tin ở trang chi tiết.
 * `onSaved` nhận NCC sau khi lưu.
 */
export function useVendorForm({
	vendor,
	onSaved,
}: {
	vendor?: Vendor;
	onSaved?: (vendor: Vendor) => void | Promise<void>;
}) {
	const create = useCreateVendor();
	const update = useUpdateVendor(vendor?.id ?? "");

	const form = useForm({
		defaultValues: {
			code: vendor?.code ?? "",
			name: vendor?.name ?? "",
			alias: vendor?.alias ?? "",
			tax_code: vendor?.tax_code ?? "",
			address: vendor?.address ?? "",
			phone: vendor?.phone ?? "",
			email: vendor?.email ?? "",
			notes: vendor?.notes ?? "",
			is_active: vendor?.is_active ?? true,
		},
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			const text = Object.fromEntries(
				TEXT_FIELDS.map((key) => [key, value[key].trim()]),
			) as Record<(typeof TEXT_FIELDS)[number], string>;
			const base = { code: normalizeCode(value.code), name: value.name.trim() };
			try {
				if (vendor) {
					// "" = xoá giá trị
					const patch = changedFields(
						{ ...base, ...text, is_active: value.is_active },
						vendor,
					);
					if (Object.keys(patch).length === 0) return;
					const { data } = await update.mutateAsync(patch);
					toast.add({ type: "success", title: "Đã cập nhật nhà cung cấp" });
					await onSaved?.(data);
				} else {
					const { data } = await create.mutateAsync({
						...base,
						// Tạo mới: bỏ các trường rỗng
						...Object.fromEntries(
							Object.entries(text).filter(([, v]) => v !== ""),
						),
					});
					toast.add({ type: "success", title: "Đã tạo nhà cung cấp" });
					await onSaved?.(data);
				}
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});
	return form;
}

export function VendorFormFields({
	form,
	disabled,
	showStatus,
}: {
	form: ReturnType<typeof useVendorForm>;
	disabled?: boolean;
	showStatus?: boolean;
}) {
	return (
		<>
			<div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
				<form.Field name="code">
					{(field) => (
						<TextFormField
							field={field}
							label="Mã NCC"
							required
							maxLength={VENDOR_CODE_MAX}
							normalize={(v) => v.toUpperCase()}
							disabled={disabled}
						/>
					)}
				</form.Field>
				<form.Field name="name">
					{(field) => (
						<TextFormField
							field={field}
							label="Tên nhà cung cấp"
							required
							maxLength={255}
							disabled={disabled}
						/>
					)}
				</form.Field>
			</div>
			<div className="grid gap-4 sm:grid-cols-2">
				<form.Field name="alias">
					{(field) => (
						<TextFormField
							field={field}
							label="Tên gọi khác"
							maxLength={255}
							disabled={disabled}
						/>
					)}
				</form.Field>
				<form.Field name="tax_code">
					{(field) => (
						<TextFormField
							field={field}
							label="Mã số thuế"
							maxLength={50}
							disabled={disabled}
						/>
					)}
				</form.Field>
				<form.Field name="phone">
					{(field) => (
						<TextFormField
							field={field}
							label="Số điện thoại"
							type="tel"
							maxLength={50}
							disabled={disabled}
						/>
					)}
				</form.Field>
				<form.Field name="email">
					{(field) => (
						<TextFormField
							field={field}
							label="Email"
							type="email"
							maxLength={255}
							disabled={disabled}
						/>
					)}
				</form.Field>
			</div>
			<form.Field name="address">
				{(field) => (
					<TextFormField
						field={field}
						label="Địa chỉ"
						maxLength={255}
						disabled={disabled}
					/>
				)}
			</form.Field>
			<form.Field name="notes">
				{(field) => (
					<TextareaFormField
						field={field}
						label="Ghi chú"
						maxLength={2000}
						disabled={disabled}
					/>
				)}
			</form.Field>
			{showStatus && (
				<form.Field name="is_active">
					{(field) => (
						<CheckboxFormField
							field={field}
							label="Đang giao dịch"
							description="NCC đã tắt không chọn được khi lập phiếu mua hàng."
							disabled={disabled}
						/>
					)}
				</form.Field>
			)}
		</>
	);
}
