import { useForm } from "@tanstack/react-form";
import * as z from "zod";
import type { VendorItem } from "#/api/vendor-api";
import { CodeNameBox } from "#/components/common/code-name";
import { FormDialog } from "#/components/common/form-dialog";
import { TextFormField } from "#/components/common/form-fields";
import { Field, FieldError, FieldLabel } from "#/components/ui/field";
import { toast } from "#/components/ui/toast";
import {
	ItemCombobox,
	type ItemOption,
} from "#/features/items/components/item-combobox";
import { applyServerErrors, toFieldErrors } from "#/lib/form-errors";
import { optionalTextSchema } from "#/lib/master-data";
import { useVendorItemMutations } from "../hooks";

const schema = z.object({
	item: z.custom<ItemOption | null>(),
	vendor_item_code: optionalTextSchema(100, "Mã hàng của NCC"),
	vendor_item_name: optionalTextSchema(255, "Tên hàng của NCC"),
});

export function VendorItemDialog({
	open,
	onOpenChange,
	vendorId,
	row,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	vendorId: string;
	row?: VendorItem;
}) {
	const { put } = useVendorItemMutations(vendorId);

	const form = useForm({
		defaultValues: {
			item: null as ItemOption | null,
			vendor_item_code: row?.vendor_item_code ?? "",
			vendor_item_name: row?.vendor_item_name ?? "",
		},
		validators: {
			onSubmit: row
				? schema
				: schema.refine((v) => !!v.item, {
						path: ["item"],
						message: "Vui lòng chọn hàng",
					}),
		},
		onSubmit: async ({ value }) => {
			const item = row?.item ?? (value.item as ItemOption);
			try {
				const { status } = await put.mutateAsync({
					itemId: item.id,
					input: {
						vendor_item_code: value.vendor_item_code.trim() || undefined,
						vendor_item_name: value.vendor_item_name.trim() || undefined,
					},
				});
				toast.add({
					type: "success",
					title: row
						? `Đã cập nhật ${item.code}`
						: status === 201
							? `Đã thêm ${item.code}`
							: `${item.code} đã có trong danh sách, đã cập nhật mã / tên của NCC`,
				});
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
			onOpenChange={(next) => {
				onOpenChange(next);
				if (!next) form.reset();
			}}
			form={form}
			title={row ? `Sửa ${row.item.code}` : "Thêm hàng cung cấp"}
			description={
				row
					? "Muốn đổi hàng: bỏ dòng này rồi thêm hàng mới."
					: "Phiếu mua hàng của NCC này chỉ đặt được các hàng trong danh sách."
			}
			submitLabel={row ? "Lưu" : "Thêm hàng"}
			className="sm:max-w-lg"
		>
			{row ? (
				<Field>
					<FieldLabel>Hàng hoá</FieldLabel>
					<CodeNameBox name={row.item.name} code={row.item.code} />
				</Field>
			) : (
				<form.Field name="item">
					{(field) => (
						<Field data-invalid={field.state.meta.errors.length > 0}>
							<FieldLabel htmlFor={field.name}>
								Hàng hoá<span className="text-destructive">*</span>
							</FieldLabel>
							<ItemCombobox
								id={field.name}
								value={field.state.value}
								onChange={field.handleChange}
								filter={{ is_stock_tracked: true, is_active: true }}
								invalid={field.state.meta.errors.length > 0}
							/>
							<FieldError errors={toFieldErrors(field.state.meta.errors)} />
						</Field>
					)}
				</form.Field>
			)}
			<form.Field name="vendor_item_code">
				{(field) => (
					<TextFormField
						field={field}
						label="Mã hàng của NCC"
						description="Không bắt buộc. Không trùng với hàng khác của NCC này."
						maxLength={100}
					/>
				)}
			</form.Field>
			<form.Field name="vendor_item_name">
				{(field) => (
					<TextFormField
						field={field}
						label="Tên hàng của NCC"
						description="Không bắt buộc. Tên in trên báo giá / hoá đơn của NCC."
						maxLength={255}
					/>
				)}
			</form.Field>
		</FormDialog>
	);
}
