import { useForm, useStore } from "@tanstack/react-form";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import * as z from "zod";
import type { ItemRef, VendorRef } from "#/api/vendor-api";
import type { UpdateVendorLotInput, VendorLot } from "#/api/vendor-lot-api";
import { FormDialog } from "#/components/common/form-dialog";
import {
	FormField,
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import {
	PartialDateInput,
	PartialDateModeToggle,
} from "#/components/common/partial-date-input";
import { Field, FieldLabel } from "#/components/ui/field";
import { Input } from "#/components/ui/input";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import {
	ItemCombobox,
	type ItemOption,
} from "#/features/items/components/item-combobox";
import { VendorCombobox } from "#/features/vendors/components/vendor-combobox";
import { VendorItemCombobox } from "#/features/vendors/components/vendor-item-combobox";
import { applyServerErrors } from "#/lib/form-errors";
import { optionalTextSchema } from "#/lib/master-data";
import {
	convertPartialDate,
	expiryAfterMfg,
	initialMonthMode,
	optionalPartialDateSchema,
	SAME_PRECISION_MESSAGE,
	samePrecision,
} from "#/lib/partial-date";
import { useCreateVendorLot, useVendorLotMutations } from "../hooks";
import { CoaNameField, useCoaNameSuggestion } from "./coa-name-field";

const schema = z
	.object({
		vendor: z.custom<VendorRef | null>(),
		item: z.custom<ItemOption | null>(),
		vendor_lot_code: z
			.string()
			.trim()
			.min(1, "Vui lòng nhập số lô NCC")
			.max(100, "Số lô NCC tối đa 100 ký tự"),
		coa_name: optionalTextSchema(255, "Tên trên COA"),
		manufacturer: optionalTextSchema(255, "Nhà sản xuất"),
		origin: optionalTextSchema(100, "Xuất xứ"),
		mfg_date: optionalPartialDateSchema("Ngày sản xuất"),
		expiry_date: optionalPartialDateSchema("Hạn dùng"),
		notes: optionalTextSchema(2000, "Ghi chú"),
	})
	.refine((v) => samePrecision(v.mfg_date, v.expiry_date), {
		path: ["expiry_date"],
		message: SAME_PRECISION_MESSAGE,
	})
	.refine((v) => expiryAfterMfg(v.mfg_date, v.expiry_date), {
		path: ["expiry_date"],
		message: "Hạn dùng phải sau ngày sản xuất",
	});

export function VendorLotDialog({
	open,
	onOpenChange,
	vendorLot,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	vendorLot?: VendorLot;
}) {
	const navigate = useNavigate();
	const canSave = usePermission("LOT_UPDATE");
	const canPickVendor = usePermission("VENDOR_VIEW");
	const create = useCreateVendorLot();
	const { update } = useVendorLotMutations(vendorLot?.id ?? "");
	const [dateMonth, setDateMonth] = useState(() =>
		initialMonthMode(vendorLot?.mfg_date, vendorLot?.expiry_date),
	);

	const form = useForm({
		defaultValues: {
			vendor: (vendorLot?.vendor ?? null) as VendorRef | null,
			item: (vendorLot?.item ?? null) as ItemOption | null,
			vendor_lot_code: vendorLot?.vendor_lot_code ?? "",
			coa_name: vendorLot?.coa_name ?? "",
			manufacturer: vendorLot?.manufacturer ?? "",
			origin: vendorLot?.origin ?? "",
			mfg_date: vendorLot?.mfg_date ?? "",
			expiry_date: vendorLot?.expiry_date ?? "",
			notes: vendorLot?.notes ?? "",
		},
		validators: {
			onSubmit: vendorLot
				? schema
				: schema.refine((v) => !!v.item, {
						path: ["item"],
						message: "Vui lòng chọn hàng hoá",
					}),
		},
		onSubmit: async ({ value }) => {
			const code = value.vendor_lot_code.trim();
			const coaName = value.coa_name.trim();
			const manufacturer = value.manufacturer.trim();
			const origin = value.origin.trim();
			const notes = value.notes.trim();
			try {
				if (vendorLot) {
					const patch: UpdateVendorLotInput = {};
					if (code !== vendorLot.vendor_lot_code) patch.vendor_lot_code = code;
					if (coaName !== (vendorLot.coa_name ?? "")) patch.coa_name = coaName;
					if (manufacturer !== (vendorLot.manufacturer ?? ""))
						patch.manufacturer = manufacturer;
					if (origin !== (vendorLot.origin ?? "")) patch.origin = origin;
					if (value.mfg_date !== (vendorLot.mfg_date ?? ""))
						patch.mfg_date = value.mfg_date || null;
					if (value.expiry_date !== (vendorLot.expiry_date ?? ""))
						patch.expiry_date = value.expiry_date || null;
					if (notes !== (vendorLot.notes ?? "")) patch.notes = notes;
					if (Object.keys(patch).length > 0) await update.mutateAsync(patch);
					toast.add({ type: "success", title: "Đã cập nhật lô NCC" });
					onOpenChange(false);
				} else {
					const { data } = await create.mutateAsync({
						item_id: (value.item as ItemOption).id,
						vendor_id: value.vendor?.id ?? null,
						vendor_lot_code: code,
						coa_name: coaName || null,
						manufacturer: manufacturer || null,
						origin: origin || null,
						mfg_date: value.mfg_date || null,
						expiry_date: value.expiry_date || null,
						notes: notes || null,
					});
					toast.add({ type: "success", title: "Đã khai báo lô NCC" });
					onOpenChange(false);
					await navigate({
						to: "/vendor-lots/$vendorLotId",
						params: { vendorLotId: data.id },
					});
				}
				form.reset();
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});

	const switchDateMode = (month: boolean) => {
		setDateMonth(month);
		form.setFieldValue("mfg_date", (v) => convertPartialDate(v, month));
		form.setFieldValue("expiry_date", (v) => convertPartialDate(v, month));
	};

	const itemId = useStore(form.store, (s) => s.values.item?.id);
	const vendorId = useStore(form.store, (s) => s.values.vendor?.id);
	const suggestedName = useCoaNameSuggestion({
		form,
		name: "coa_name",
		itemId,
		vendorId,
		active: open && canSave,
		autofill: !vendorLot,
	});

	return (
		<FormDialog
			open={open}
			onOpenChange={onOpenChange}
			form={form}
			title={
				vendorLot ? `Lô NCC ${vendorLot.vendor_lot_code}` : "Khai báo lô NCC"
			}
			description={
				vendorLot
					? "Đổi hạn dùng sẽ áp dụng cho mọi lô nội bộ đang gắn lô NCC này."
					: "Số lô in trên bao bì của nhà cung cấp / nhà sản xuất. Hạn dùng có thể chỉ ghi tháng."
			}
			readOnly={!canSave}
			submitLabel={vendorLot ? "Lưu" : "Khai báo"}
			className="sm:max-w-xl"
		>
			{vendorLot ? (
				<div className="grid gap-4 sm:grid-cols-2">
					<Field>
						<FieldLabel>Hàng hoá</FieldLabel>
						<Input
							value={`${vendorLot.item.code} — ${vendorLot.item.name}`}
							disabled
						/>
					</Field>
					<Field>
						<FieldLabel>Nhà cung cấp</FieldLabel>
						<Input
							value={
								vendorLot.vendor
									? `${vendorLot.vendor.code} — ${vendorLot.vendor.name}`
									: "Không có (mua lẻ)"
							}
							disabled
						/>
					</Field>
				</div>
			) : (
				<>
					{canPickVendor && (
						<form.Field
							name="vendor"
							listeners={{
								onChange: () => form.setFieldValue("item", null),
							}}
						>
							{(field) => (
								<FormField
									field={field}
									label="Nhà cung cấp"
									description="Bỏ trống nếu mua lẻ không qua NCC trong danh mục."
								>
									<VendorCombobox
										id={field.name}
										value={field.state.value}
										onChange={field.handleChange}
										clearable
									/>
								</FormField>
							)}
						</form.Field>
					)}
					<form.Subscribe selector={(s) => s.values.vendor?.id}>
						{(vendorId) => (
							<form.Field name="item">
								{(field) => (
									<FormField field={field} label="Hàng hoá" required>
										{vendorId ? (
											<VendorItemCombobox
												id={field.name}
												vendorId={vendorId}
												value={field.state.value as ItemRef | null}
												onChange={field.handleChange}
												invalid={field.state.meta.errors.length > 0}
											/>
										) : (
											<ItemCombobox
												id={field.name}
												value={field.state.value}
												onChange={field.handleChange}
												filter={{ is_stock_tracked: true }}
												invalid={field.state.meta.errors.length > 0}
											/>
										)}
									</FormField>
								)}
							</form.Field>
						)}
					</form.Subscribe>
				</>
			)}

			<div className="grid gap-4 sm:grid-cols-2">
				<form.Field name="vendor_lot_code">
					{(field) => (
						<TextFormField
							field={field}
							label="Số lô NCC"
							required
							maxLength={100}
							placeholder="VD: 240915A"
							disabled={!canSave}
						/>
					)}
				</form.Field>
				<form.Field name="manufacturer">
					{(field) => (
						<TextFormField
							field={field}
							label="Nhà sản xuất"
							maxLength={255}
							disabled={!canSave}
						/>
					)}
				</form.Field>
				<form.Field name="origin">
					{(field) => (
						<TextFormField
							field={field}
							label="Xuất xứ"
							maxLength={100}
							placeholder="VD: Hàn Quốc"
							disabled={!canSave}
						/>
					)}
				</form.Field>
			</div>
			<form.Field name="coa_name">
				{(field) => (
					<CoaNameField
						field={field}
						suggested={suggestedName}
						disabled={!canSave}
					/>
				)}
			</form.Field>
			<div className="space-y-2">
				<div className="flex flex-wrap items-center justify-between gap-2">
					<span className="text-sm text-muted-foreground">
						Ngày sản xuất và hạn dùng nhập theo
					</span>
					<PartialDateModeToggle
						month={dateMonth}
						onChange={switchDateMode}
						disabled={!canSave}
					/>
				</div>
				<div className="grid gap-4 sm:grid-cols-2">
					<form.Field name="mfg_date">
						{(field) => (
							<FormField field={field} label="Ngày sản xuất">
								<PartialDateInput
									id={field.name}
									value={field.state.value}
									month={dateMonth}
									onChange={field.handleChange}
									onBlur={field.handleBlur}
									disabled={!canSave}
									invalid={field.state.meta.errors.length > 0}
								/>
							</FormField>
						)}
					</form.Field>
					<form.Field name="expiry_date">
						{(field) => (
							<FormField field={field} label="Hạn dùng">
								<PartialDateInput
									id={field.name}
									value={field.state.value}
									month={dateMonth}
									onChange={field.handleChange}
									onBlur={field.handleBlur}
									disabled={!canSave}
									invalid={field.state.meta.errors.length > 0}
								/>
							</FormField>
						)}
					</form.Field>
				</div>
			</div>
			<form.Field name="notes">
				{(field) => (
					<TextareaFormField
						field={field}
						label="Ghi chú"
						rows={2}
						maxLength={2000}
						disabled={!canSave}
					/>
				)}
			</form.Field>
		</FormDialog>
	);
}
