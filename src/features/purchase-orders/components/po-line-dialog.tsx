import { useForm } from "@tanstack/react-form";
import * as z from "zod";
import type {
	PurchaseOrderDetail,
	PurchaseOrderLine,
	UpdatePoLineInput,
} from "#/api/purchase-order-api";
import type { ItemRef } from "#/api/vendor-api";
import { CodeNameBox } from "#/components/common/code-name";
import { FormDialog } from "#/components/common/form-dialog";
import {
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import { Field, FieldError, FieldLabel } from "#/components/ui/field";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import { LastPriceHint } from "#/features/item-prices/components/last-price-hint";
import { ItemCombobox } from "#/features/items/components/item-combobox";
import { UnitSelect } from "#/features/items/components/unit-select";
import {
	VendorItemCombobox,
	type VendorItemOption,
} from "#/features/vendors/components/vendor-item-combobox";
import { useVendorItemMutations } from "#/features/vendors/hooks";
import { dec } from "#/lib/decimal";
import { applyServerErrors, toFieldErrors } from "#/lib/form-errors";
import { formatMoney, formatNumber } from "#/lib/format";
import {
	decimalSchema,
	isValidDecimal,
	normalizeDecimal,
	optionalDecimalSchema,
	optionalTextSchema,
	sameDecimal,
	toOptionalDecimal,
} from "#/lib/master-data";
import { PRICE_LIMIT, QTY_LIMIT, VAT_LIMIT } from "../constants";
import { usePoMutations } from "../hooks";

type PickedItem = Pick<
	VendorItemOption,
	| "id"
	| "code"
	| "name"
	| "item_type"
	| "is_active"
	| "vendor_item_code"
	| "vendor_item_name"
>;

const schema = z.object({
	item: z.custom<PickedItem | null>(),
	vendor_item_code: optionalTextSchema(100, "Mã hàng của NCC"),
	vendor_item_name: optionalTextSchema(255, "Tên hàng của NCC"),
	uom_id: z.string().min(1, "Vui lòng chọn đơn vị"),
	ordered_qty: decimalSchema(
		QTY_LIMIT,
		"Số lượng phải lớn hơn 0, tối đa 12 chữ số phần nguyên và 3 chữ số thập phân",
	),
	unit_price: decimalSchema(
		PRICE_LIMIT,
		"Đơn giá phải từ 0 trở lên, tối đa 11 chữ số phần nguyên và 4 chữ số thập phân",
	),
	vat_rate_pct: optionalDecimalSchema(
		VAT_LIMIT,
		"Thuế suất VAT phải từ 0 đến 100, tối đa 2 chữ số thập phân",
	).refine((v) => !v.trim() || dec.lte(v, 100), "Thuế suất VAT tối đa 100%"),
	notes: optionalTextSchema(500, "Ghi chú dòng"),
});

export function PoLineDialog({
	open,
	onOpenChange,
	po,
	line,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	po: PurchaseOrderDetail;
	line?: PurchaseOrderLine;
}) {
	const canPickVendorItems = usePermission("VENDOR_VIEW");
	const canNameVendorItems =
		usePermission("VENDOR_UPDATE") && canPickVendorItems;
	const { addLine, updateLine, refresh } = usePoMutations(po.id);
	const { put: putVendorItem } = useVendorItemMutations(po.vendor.id);
	const saveVendorNames = async (
		itemId: string,
		current: Pick<PickedItem, "vendor_item_code" | "vendor_item_name">,
		value: { vendor_item_code: string; vendor_item_name: string },
	) => {
		const code = value.vendor_item_code.trim();
		const name = value.vendor_item_name.trim();
		if (
			!canNameVendorItems ||
			(code === (current.vendor_item_code ?? "") &&
				name === (current.vendor_item_name ?? ""))
		)
			return false;
		await putVendorItem.mutateAsync({
			itemId,
			input: {
				vendor_item_code: code || undefined,
				vendor_item_name: name || undefined,
			},
		});
		return true;
	};

	const form = useForm({
		defaultValues: {
			item: (line?.item ?? null) as PickedItem | null,
			vendor_item_code: line?.vendor_item_code ?? "",
			vendor_item_name: line?.vendor_item_name ?? "",
			uom_id: line?.uom_id ?? "",
			ordered_qty: line?.ordered_qty ?? "",
			unit_price: line?.unit_price ?? "",
			vat_rate_pct:
				line && !sameDecimal(line.vat_rate_pct, "0") ? line.vat_rate_pct : "",
			notes: line?.notes ?? "",
		},
		validators: {
			onSubmit: line
				? schema
				: schema.refine((v) => !!v.item, {
						path: ["item"],
						message: "Vui lòng chọn hàng",
					}),
		},
		onSubmit: async ({ value }) => {
			const values = {
				uom_id: value.uom_id,
				ordered_qty: normalizeDecimal(value.ordered_qty),
				unit_price: normalizeDecimal(value.unit_price),
				vat_rate_pct: toOptionalDecimal(value.vat_rate_pct) ?? "0",
				notes: value.notes.trim(),
			};
			try {
				if (!line) {
					const item = value.item as PickedItem;
					await saveVendorNames(item.id, item, value);
					await addLine.mutateAsync({
						item_id: item.id,
						...values,
						notes: values.notes || undefined,
					});
					toast.add({ type: "success", title: "Đã thêm dòng" });
				} else {
					const patch: UpdatePoLineInput = {};
					if (values.uom_id !== line.uom_id) patch.uom_id = values.uom_id;
					if (!sameDecimal(values.ordered_qty, line.ordered_qty))
						patch.ordered_qty = values.ordered_qty;
					if (!sameDecimal(values.unit_price, line.unit_price))
						patch.unit_price = values.unit_price;
					if (!sameDecimal(values.vat_rate_pct, line.vat_rate_pct))
						patch.vat_rate_pct = values.vat_rate_pct;
					if (values.notes !== (line.notes ?? "")) patch.notes = values.notes;
					if (Object.keys(patch).length > 0)
						await updateLine.mutateAsync({ lineId: line.id, input: patch });
					if (await saveVendorNames(line.item.id, line, value)) await refresh();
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
			title={line ? `Dòng ${line.line_no}` : "Thêm dòng hàng"}
			description={
				line
					? "Muốn đổi hàng: xoá dòng này rồi thêm dòng mới."
					: `Chỉ chọn được hàng trong danh sách hàng của ${po.vendor.code}.`
			}
			submitLabel={line ? "Lưu" : "Thêm dòng"}
			className="sm:max-w-xl"
		>
			{line ? (
				<Field>
					<FieldLabel>Hàng hoá</FieldLabel>
					<CodeNameBox name={line.item.name} code={line.item.code} />
				</Field>
			) : (
				<form.Field
					name="item"
					listeners={{
						onChange: ({ value }) => {
							form.setFieldValue("uom_id", "");
							form.setFieldValue(
								"vendor_item_code",
								value?.vendor_item_code ?? "",
							);
							form.setFieldValue(
								"vendor_item_name",
								value?.vendor_item_name ?? "",
							);
						},
					}}
				>
					{(field) => (
						<Field data-invalid={field.state.meta.errors.length > 0}>
							<FieldLabel htmlFor={field.name}>
								Hàng hoá<span className="text-destructive">*</span>
							</FieldLabel>
							{canPickVendorItems ? (
								<VendorItemCombobox
									id={field.name}
									vendorId={po.vendor.id}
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
							<FieldError errors={toFieldErrors(field.state.meta.errors)} />
						</Field>
					)}
				</form.Field>
			)}

			{canNameVendorItems && (
				<div className="grid gap-4 sm:grid-cols-2">
					<form.Field name="vendor_item_code">
						{(field) => (
							<TextFormField
								field={field}
								label="Mã hàng của NCC"
								description="Nhớ cho lần đặt sau, hiện trên phiếu mua và phiếu nhập."
								maxLength={100}
							/>
						)}
					</form.Field>
					<form.Field name="vendor_item_name">
						{(field) => (
							<TextFormField
								field={field}
								label="Tên hàng của NCC"
								maxLength={255}
							/>
						)}
					</form.Field>
				</div>
			)}

			<form.Subscribe selector={(s) => s.values.item?.id}>
				{(itemId) => (
					<div className="grid gap-4 sm:grid-cols-2">
						<form.Field name="ordered_qty">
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
								<Field data-invalid={field.state.meta.errors.length > 0}>
									<FieldLabel htmlFor={field.name}>
										Đơn vị<span className="text-destructive">*</span>
									</FieldLabel>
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
									<FieldError errors={toFieldErrors(field.state.meta.errors)} />
								</Field>
							)}
						</form.Field>
					</div>
				)}
			</form.Subscribe>

			<div className="grid gap-4 sm:grid-cols-2">
				<form.Field name="unit_price">
					{(field) => (
						<TextFormField
							field={field}
							label="Đơn giá (chưa VAT)"
							required
							inputMode="decimal"
							suffix={po.currency}
						/>
					)}
				</form.Field>
				<form.Field name="vat_rate_pct">
					{(field) => (
						<TextFormField
							field={field}
							label="Thuế suất VAT"
							inputMode="decimal"
							placeholder="0"
							suffix="%"
						/>
					)}
				</form.Field>
			</div>

			{!line && (
				<form.Subscribe selector={(s) => s.values.item?.id}>
					{(itemId) => (
						<LastPriceHint
							itemId={itemId}
							vendorId={po.vendor.id}
							currency={po.currency}
							onUse={(last) => {
								form.setFieldValue(
									"unit_price",
									normalizeDecimal(last.unit_price),
								);
								form.setFieldValue(
									"vat_rate_pct",
									sameDecimal(last.vat_rate_pct, "0")
										? ""
										: normalizeDecimal(last.vat_rate_pct),
								);
							}}
						/>
					)}
				</form.Subscribe>
			)}

			<form.Subscribe
				selector={(s) =>
					[
						s.values.ordered_qty,
						s.values.unit_price,
						s.values.vat_rate_pct,
					] as const
				}
			>
				{([qty, price, vat]) => (
					<LinePreview
						qty={qty}
						price={price}
						vat={vat}
						currency={po.currency}
					/>
				)}
			</form.Subscribe>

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

function LinePreview({
	qty,
	price,
	vat,
	currency,
}: {
	qty: string;
	price: string;
	vat: string;
	currency: string;
}) {
	if (!isValidDecimal(qty, QTY_LIMIT) || !isValidDecimal(price, PRICE_LIMIT))
		return null;
	const amount = dec.mul(qty, price, 2);
	const rate = isValidDecimal(vat, VAT_LIMIT) ? dec.str(vat) : "0";
	const vatAmount = dec.div(dec.mul(amount, rate), 100, 2);
	return (
		<div className="rounded-2xl bg-muted/50 px-4 py-3 text-sm">
			<div className="flex justify-between">
				<span className="text-muted-foreground">Thành tiền (tạm tính)</span>
				<span>{formatMoney(amount, currency)}</span>
			</div>
			{dec.sign(rate) > 0 && (
				<div className="flex justify-between">
					<span className="text-muted-foreground">
						VAT {formatNumber(rate)}%
					</span>
					<span>{formatMoney(vatAmount, currency)}</span>
				</div>
			)}
			<div className="flex justify-between font-medium">
				<span>Cộng</span>
				<span>{formatMoney(dec.add(amount, vatAmount), currency)}</span>
			</div>
		</div>
	);
}
