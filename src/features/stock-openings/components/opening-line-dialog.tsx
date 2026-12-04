import { useForm } from "@tanstack/react-form";
import * as z from "zod";
import type {
	StockOpeningDetail,
	StockOpeningLine,
	UpdateOpeningLineInput,
} from "#/api/stock-opening-api";
import type { LotStatus, VendorLotRef } from "#/api/stock-types";
import { FormDialog } from "#/components/common/form-dialog";
import {
	FormField,
	SelectFormField,
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import { Field, FieldLabel } from "#/components/ui/field";
import { Input } from "#/components/ui/input";
import { toast } from "#/components/ui/toast";
import {
	ItemCombobox,
	type ItemOption,
} from "#/features/items/components/item-combobox";
import { UnitSelect } from "#/features/items/components/unit-select";
import {
	binTypesForLotStatus,
	LOT_CODE_MAX,
	lotCodeError,
	lotStatusOptions,
	MAX_PACKAGES,
	QTY_LIMIT,
	QTY_MESSAGE,
	UNIT_COST_VND_LIMIT,
	UNIT_COST_VND_MESSAGE,
} from "#/features/stock-docs/constants";
import { VendorLotCombobox } from "#/features/vendor-lots/components/vendor-lot-combobox";
import {
	BinCombobox,
	type BinOption,
} from "#/features/warehouse/components/warehouse-comboboxes";
import { applyServerErrors } from "#/lib/form-errors";
import {
	decimalSchema,
	normalizeDecimal,
	optionalIntSchema,
	optionalTextSchema,
	sameDecimal,
	toOptionalInt,
} from "#/lib/master-data";
import { useOpeningMutations } from "../hooks";

const schema = z
	.object({
		item: z.custom<ItemOption | null>(),
		uom_id: z.string().min(1, "Vui lòng chọn đơn vị"),
		qty: decimalSchema(QTY_LIMIT, QTY_MESSAGE),
		lot_status: z.string(),
		bin: z
			.custom<BinOption | null>()
			.refine((v) => !!v, "Vui lòng chọn vị trí"),
		lot_code: z.string(),
		vendor_lot: z.custom<VendorLotRef | null>(),
		unit_cost_vnd: decimalSchema(UNIT_COST_VND_LIMIT, UNIT_COST_VND_MESSAGE),
		package_count: optionalIntSchema(
			1,
			MAX_PACKAGES,
			`Số thùng phải từ 1 đến ${MAX_PACKAGES}`,
		),
		notes: optionalTextSchema(500, "Ghi chú dòng"),
	})
	.superRefine((v, ctx) => {
		const lotError = lotCodeError(v.lot_code);
		if (lotError)
			ctx.addIssue({ code: "custom", path: ["lot_code"], message: lotError });
		const allowed = binTypesForLotStatus[v.lot_status as LotStatus];
		if (v.bin && allowed && !allowed.includes(v.bin.bin_type))
			ctx.addIssue({
				code: "custom",
				path: ["bin"],
				message: "Loại vị trí không hợp với trạng thái QC của lô",
			});
	});

/** Thêm / sửa dòng tồn đầu kỳ (phiếu nháp). Không đổi được hàng của dòng */
export function OpeningLineDialog({
	open,
	onOpenChange,
	opening,
	line,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	opening: StockOpeningDetail;
	line?: StockOpeningLine;
}) {
	const { addLine, updateLine } = useOpeningMutations(opening.id);

	const form = useForm({
		defaultValues: {
			item: (line?.item ?? null) as ItemOption | null,
			uom_id: line?.uom_id ?? "",
			qty: line?.qty ?? "",
			lot_status: (line?.lot_status ?? "RELEASED") as string,
			bin: (line?.bin ?? null) as BinOption | null,
			lot_code: line?.lot_code ?? "",
			vendor_lot: (line?.vendor_lot ?? null) as VendorLotRef | null,
			unit_cost_vnd: line?.unit_cost_vnd ?? "",
			package_count: line?.package_count ? String(line.package_count) : "",
			notes: line?.notes ?? "",
		},
		validators: {
			onSubmit: line
				? schema
				: schema.refine((v) => !!v.item, {
						path: ["item"],
						message: "Vui lòng chọn hàng hoá",
					}),
		},
		onSubmit: async ({ value }) => {
			const values = {
				storage_bin_id: (value.bin as BinOption).id,
				uom_id: value.uom_id,
				qty: normalizeDecimal(value.qty),
				lot_code: value.lot_code.trim().toUpperCase(),
				vendor_lot_id: value.vendor_lot?.id ?? null,
				lot_status: value.lot_status as LotStatus,
				unit_cost_vnd: normalizeDecimal(value.unit_cost_vnd),
				package_count: toOptionalInt(value.package_count) ?? null,
				notes: value.notes.trim(),
			};
			try {
				if (!line) {
					await addLine.mutateAsync({
						item_id: (value.item as ItemOption).id,
						...values,
						lot_code: values.lot_code || null,
						notes: values.notes || null,
					});
					toast.add({ type: "success", title: "Đã thêm dòng" });
				} else {
					const patch: UpdateOpeningLineInput = {};
					if (values.storage_bin_id !== line.bin.id)
						patch.storage_bin_id = values.storage_bin_id;
					if (values.uom_id !== line.uom_id) patch.uom_id = values.uom_id;
					if (!sameDecimal(values.qty, line.qty)) patch.qty = values.qty;
					if (values.lot_code !== (line.lot_code ?? ""))
						patch.lot_code = values.lot_code;
					if (values.vendor_lot_id !== (line.vendor_lot?.id ?? null))
						patch.vendor_lot_id = values.vendor_lot_id;
					if (values.lot_status !== line.lot_status)
						patch.lot_status = values.lot_status;
					if (!sameDecimal(values.unit_cost_vnd, line.unit_cost_vnd))
						patch.unit_cost_vnd = values.unit_cost_vnd;
					if (values.package_count !== line.package_count)
						patch.package_count = values.package_count;
					if (values.notes !== (line.notes ?? "")) patch.notes = values.notes;
					if (Object.keys(patch).length > 0)
						await updateLine.mutateAsync({ lineId: line.id, input: patch });
					toast.add({
						type: "success",
						title: `Đã cập nhật dòng ${line.line_no}`,
					});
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
			title={line ? `Dòng ${line.line_no}` : "Thêm dòng tồn"}
			description={
				line
					? "Muốn đổi hàng: xoá dòng này rồi thêm dòng mới."
					: "Mỗi dòng là lượng của một lô tại một vị trí. Các dòng cùng mã lô gộp thành một lô ở nhiều vị trí."
			}
			submitLabel={line ? "Lưu" : "Thêm dòng"}
			className="sm:max-w-2xl"
		>
			{line ? (
				<Field>
					<FieldLabel>Hàng hoá</FieldLabel>
					<Input value={`${line.item.code} — ${line.item.name}`} disabled />
				</Field>
			) : (
				<form.Field
					name="item"
					listeners={{
						// Đổi hàng → chọn lại đơn vị, lô NCC
						onChange: () => {
							form.setFieldValue("uom_id", "");
							form.setFieldValue("vendor_lot", null);
						},
					}}
				>
					{(field) => (
						<FormField field={field} label="Hàng hoá" required>
							<ItemCombobox
								id={field.name}
								value={field.state.value}
								onChange={field.handleChange}
								filter={{ is_stock_tracked: true }}
								invalid={field.state.meta.errors.length > 0}
							/>
						</FormField>
					)}
				</form.Field>
			)}

			<form.Subscribe selector={(s) => s.values.item?.id}>
				{(itemId) => (
					<>
						<div className="grid gap-4 sm:grid-cols-2">
							<form.Field name="qty">
								{(field) => (
									<TextFormField
										field={field}
										label="Số lượng"
										required
										inputMode="decimal"
									/>
								)}
							</form.Field>
							<form.Field name="uom_id">
								{(field) => (
									<FormField field={field} label="Đơn vị" required>
										<UnitSelect
											id={field.name}
											itemId={itemId}
											value={field.state.value}
											onChange={field.handleChange}
											current={
												line
													? { id: line.uom_id, code: line.uom_code }
													: undefined
											}
											invalid={field.state.meta.errors.length > 0}
										/>
									</FormField>
								)}
							</form.Field>
						</div>

						<div className="grid gap-4 sm:grid-cols-2">
							<form.Field
								name="lot_status"
								listeners={{
									// Đổi trạng thái QC → bỏ vị trí nếu không còn hợp loại
									onChange: ({ value }) => {
										const bin = form.getFieldValue("bin");
										const allowed = binTypesForLotStatus[value as LotStatus];
										if (bin && !allowed.includes(bin.bin_type))
											form.setFieldValue("bin", null);
									},
								}}
							>
								{(field) => (
									<SelectFormField
										field={field}
										label="Trạng thái QC của lô"
										options={lotStatusOptions}
										description="Chờ QC → vị trí tạm trữ; đã duyệt → lưu trữ / tạm trữ; không đạt → trả hàng / huỷ."
									/>
								)}
							</form.Field>
							<form.Subscribe
								selector={(s) => [s.values.lot_status, s.values.item] as const}
							>
								{([status, item]) => (
									<form.Field name="bin">
										{(field) => (
											<FormField field={field} label="Vị trí" required>
												<BinCombobox
													id={field.name}
													value={field.state.value}
													onChange={field.handleChange}
													allowedTypes={
														binTypesForLotStatus[status as LotStatus]
													}
													itemType={item?.item_type}
													invalid={field.state.meta.errors.length > 0}
												/>
											</FormField>
										)}
									</form.Field>
								)}
							</form.Subscribe>
						</div>

						<div className="grid gap-4 sm:grid-cols-2">
							<form.Field name="lot_code">
								{(field) => (
									<TextFormField
										field={field}
										label="Mã lô"
										maxLength={LOT_CODE_MAX}
										normalize={(v) => v.toUpperCase()}
										placeholder="Để trống: hệ thống tự cấp"
										description="Mã lô cũ đang dùng trong kho (nếu có)."
									/>
								)}
							</form.Field>
							<form.Field name="vendor_lot">
								{(field) => (
									<FormField field={field} label="Lô NCC">
										<VendorLotCombobox
											id={field.name}
											itemId={itemId}
											value={field.state.value}
											onChange={field.handleChange}
											clearable
										/>
									</FormField>
								)}
							</form.Field>
						</div>
					</>
				)}
			</form.Subscribe>

			<div className="grid gap-4 sm:grid-cols-2">
				<form.Field name="unit_cost_vnd">
					{(field) => (
						<TextFormField
							field={field}
							label="Giá vốn / đơn vị cơ sở"
							required
							inputMode="decimal"
							suffix="VND"
							description="Theo đơn vị chính của hàng; nhập 0 nếu là hàng tặng / mẫu."
						/>
					)}
				</form.Field>
				<form.Field name="package_count">
					{(field) => (
						<TextFormField
							field={field}
							label="Số thùng"
							inputMode="numeric"
							placeholder="Không chia thùng"
							description="Tạo mã thùng để in nhãn khi ghi sổ."
						/>
					)}
				</form.Field>
			</div>

			<form.Field name="notes">
				{(field) => (
					<TextareaFormField
						field={field}
						label="Ghi chú dòng"
						rows={2}
						maxLength={500}
					/>
				)}
			</form.Field>
		</FormDialog>
	);
}
