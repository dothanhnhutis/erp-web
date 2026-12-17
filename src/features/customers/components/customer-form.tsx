import { useForm } from "@tanstack/react-form";
import * as z from "zod";
import type { Customer } from "#/api/customer-api";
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
	optionalIntSchema,
	optionalTextSchema,
	toOptionalInt,
} from "#/lib/master-data";
import { useCreateCustomer, useUpdateCustomer } from "../hooks";

export const CUSTOMER_CODE_MAX = 50;

const schema = z.object({
	code: codeSchema(CUSTOMER_CODE_MAX),
	name: nameSchema(255, "tên khách hàng"),
	alias: optionalTextSchema(255, "Tên gọi khác"),
	tax_code: optionalTextSchema(50, "Mã số thuế"),
	address: optionalTextSchema(500, "Địa chỉ"),
	phone: optionalTextSchema(50, "Số điện thoại"),
	email: z
		.string()
		.max(255, "Email tối đa 255 ký tự")
		.refine(
			(v) => !v.trim() || z.email().safeParse(v.trim()).success,
			"Email không hợp lệ",
		),
	contact_name: optionalTextSchema(255, "Người liên hệ"),
	payment_term_days: optionalIntSchema(
		0,
		365,
		"Hạn thanh toán là số ngày từ 0 đến 365",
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
	"contact_name",
	"notes",
] as const;

export function useCustomerForm({
	customer,
	onSaved,
}: {
	customer?: Customer;
	onSaved?: (customer: Customer) => void | Promise<void>;
}) {
	const create = useCreateCustomer();
	const update = useUpdateCustomer(customer?.id ?? "");

	const form = useForm({
		defaultValues: {
			code: customer?.code ?? "",
			name: customer?.name ?? "",
			alias: customer?.alias ?? "",
			tax_code: customer?.tax_code ?? "",
			address: customer?.address ?? "",
			phone: customer?.phone ?? "",
			email: customer?.email ?? "",
			contact_name: customer?.contact_name ?? "",
			payment_term_days: customer?.payment_term_days?.toString() ?? "",
			notes: customer?.notes ?? "",
			is_active: customer?.is_active ?? true,
		},
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			const text = Object.fromEntries(
				TEXT_FIELDS.map((key) => [key, value[key].trim()]),
			) as Record<(typeof TEXT_FIELDS)[number], string>;
			const base = { code: normalizeCode(value.code), name: value.name.trim() };
			const term = toOptionalInt(value.payment_term_days);
			try {
				if (customer) {
					const patch = changedFields(
						{
							...base,
							...text,
							payment_term_days: term ?? null,
							is_active: value.is_active,
						},
						customer,
					);
					if (Object.keys(patch).length === 0) return;
					const { data } = await update.mutateAsync(patch);
					toast.add({ type: "success", title: "Đã cập nhật khách hàng" });
					await onSaved?.(data);
				} else {
					const { data } = await create.mutateAsync({
						...base,
						...Object.fromEntries(
							Object.entries(text).filter(([, v]) => v !== ""),
						),
						payment_term_days: term,
					});
					toast.add({ type: "success", title: "Đã tạo khách hàng" });
					await onSaved?.(data);
				}
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});
	return form;
}

export function CustomerFormFields({
	form,
	disabled,
	showStatus,
}: {
	form: ReturnType<typeof useCustomerForm>;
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
							label="Mã khách hàng"
							required
							maxLength={CUSTOMER_CODE_MAX}
							normalize={(v) => v.toUpperCase()}
							disabled={disabled}
						/>
					)}
				</form.Field>
				<form.Field name="name">
					{(field) => (
						<TextFormField
							field={field}
							label="Tên khách hàng"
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
				<form.Field name="contact_name">
					{(field) => (
						<TextFormField
							field={field}
							label="Người liên hệ"
							maxLength={255}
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
							description="Dùng để liên hệ khi phải thu hồi hàng."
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
				<form.Field name="payment_term_days">
					{(field) => (
						<TextFormField
							field={field}
							label="Hạn thanh toán"
							inputMode="numeric"
							maxLength={3}
							suffix="ngày"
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
						maxLength={500}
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
							description="Khách đã tắt không chọn được khi lập đơn bán và phiếu xuất bán."
							disabled={disabled}
						/>
					)}
				</form.Field>
			)}
		</>
	);
}
