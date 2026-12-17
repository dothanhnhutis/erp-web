import { useForm } from "@tanstack/react-form";
import * as z from "zod";
import type { CustomerAddress } from "#/api/customer-api";
import { FormDialog } from "#/components/common/form-dialog";
import {
	CheckboxFormField,
	TextFormField,
} from "#/components/common/form-fields";
import { toast } from "#/components/ui/toast";
import { applyServerErrors } from "#/lib/form-errors";
import {
	changedFields,
	nameSchema,
	optionalTextSchema,
} from "#/lib/master-data";
import { useAddressMutations } from "../hooks";

const schema = z.object({
	label: nameSchema(100, "tên gợi nhớ"),
	address: nameSchema(500, "địa chỉ"),
	contact_name: optionalTextSchema(255, "Người nhận"),
	phone: optionalTextSchema(50, "Số điện thoại"),
	is_default: z.boolean(),
});

export function AddressDialog({
	open,
	onOpenChange,
	customerId,
	address,
	defaultChecked,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	customerId: string;
	address?: CustomerAddress;
	defaultChecked?: boolean;
}) {
	const { add, update } = useAddressMutations(customerId);
	const form = useForm({
		defaultValues: {
			label: address?.label ?? "",
			address: address?.address ?? "",
			contact_name: address?.contact_name ?? "",
			phone: address?.phone ?? "",
			is_default: address?.is_default ?? defaultChecked ?? false,
		},
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			const next = {
				label: value.label.trim(),
				address: value.address.trim(),
				contact_name: value.contact_name.trim(),
				phone: value.phone.trim(),
				is_default: value.is_default,
			};
			try {
				if (address) {
					const patch = changedFields(next, address);
					if (Object.keys(patch).length > 0)
						await update.mutateAsync({ addressId: address.id, input: patch });
					toast.add({ type: "success", title: "Đã cập nhật địa chỉ giao" });
				} else {
					await add.mutateAsync({
						...next,
						contact_name: next.contact_name || undefined,
						phone: next.phone || undefined,
					});
					toast.add({ type: "success", title: "Đã thêm địa chỉ giao" });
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
			title={address ? `Sửa địa chỉ ${address.label}` : "Thêm địa chỉ giao"}
			description="Sửa địa chỉ ở đây không đổi địa chỉ trên các đơn đã lập."
			submitLabel={address ? "Lưu" : "Thêm địa chỉ"}
		>
			<form.Field name="label">
				{(field) => (
					<TextFormField
						field={field}
						label="Tên gợi nhớ"
						required
						maxLength={100}
						placeholder="VD: Kho Bình Dương"
					/>
				)}
			</form.Field>
			<form.Field name="address">
				{(field) => (
					<TextFormField
						field={field}
						label="Địa chỉ"
						required
						maxLength={500}
					/>
				)}
			</form.Field>
			<div className="grid gap-4 sm:grid-cols-2">
				<form.Field name="contact_name">
					{(field) => (
						<TextFormField field={field} label="Người nhận" maxLength={255} />
					)}
				</form.Field>
				<form.Field name="phone">
					{(field) => (
						<TextFormField
							field={field}
							label="Số điện thoại"
							type="tel"
							maxLength={50}
						/>
					)}
				</form.Field>
			</div>
			<form.Field name="is_default">
				{(field) => (
					<CheckboxFormField
						field={field}
						label="Địa chỉ mặc định"
						description="Tự điền khi lập đơn bán. Mỗi khách chỉ có một địa chỉ mặc định."
					/>
				)}
			</form.Field>
		</FormDialog>
	);
}
