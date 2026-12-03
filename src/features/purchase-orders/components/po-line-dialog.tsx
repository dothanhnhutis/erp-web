import { useForm } from "@tanstack/react-form";
import { useQuery } from "@tanstack/react-query";
import React from "react";
import * as z from "zod";
import type {
	PurchaseOrderDetail,
	PurchaseOrderLine,
	UpdatePoLineInput,
} from "#/api/purchase-order-api";
import type { ItemRef } from "#/api/vendor-api";
import { FormDialog } from "#/components/common/form-dialog";
import {
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import {
	Field,
	FieldDescription,
	FieldError,
	FieldLabel,
} from "#/components/ui/field";
import { Input } from "#/components/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import { ItemCombobox } from "#/features/items/components/item-combobox";
import { itemDetailQueryOptions } from "#/features/items/queries";
import { VendorItemCombobox } from "#/features/vendors/components/vendor-item-combobox";
import {
	applyServerErrors,
	getErrorMessage,
	toFieldErrors,
} from "#/lib/form-errors";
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
	ItemRef,
	"id" | "code" | "name" | "item_type" | "is_active"
>;

const schema = z.object({
	item: z.custom<PickedItem | null>(),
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
	).refine(
		(v) => !v.trim() || Number(normalizeDecimal(v)) <= 100,
		"Thuế suất VAT tối đa 100%",
	),
	notes: optionalTextSchema(500, "Ghi chú dòng"),
});

/** Thêm dòng (`line` vắng mặt) / sửa dòng của phiếu nháp. Không đổi được hàng của dòng */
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
	const { addLine, updateLine } = usePoMutations(po.id);

	const form = useForm({
		defaultValues: {
			item: (line?.item ?? null) as PickedItem | null,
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
					await addLine.mutateAsync({
						item_id: (value.item as PickedItem).id,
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
					<Input value={`${line.item.code} — ${line.item.name}`} disabled />
				</Field>
			) : (
				<form.Field
					name="item"
					listeners={{
						// Đổi hàng → chọn lại đơn vị
						onChange: () => form.setFieldValue("uom_id", ""),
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

/**
 * Đơn vị đặt mua: đơn vị chính, đơn vị cùng nhóm hoặc đơn vị đã khai báo quy đổi của hàng
 * (lấy từ `units` của chi tiết hàng hoá). Chọn hàng mới → mặc định đơn vị chính.
 */
function UnitSelect({
	id,
	itemId,
	value,
	onChange,
	current,
	invalid,
}: {
	id: string;
	itemId: string | undefined;
	value: string;
	onChange: (uomId: string) => void;
	/** Đơn vị đang lưu của dòng (giữ hiển thị dù đơn vị đã tắt) */
	current?: { id: string; code: string };
	invalid?: boolean;
}) {
	const detail = useQuery({
		...itemDetailQueryOptions(itemId ?? ""),
		enabled: !!itemId,
	});
	const units = (detail.data?.units ?? []).filter(
		(u) => u.uom.is_active || u.uom.id === current?.id,
	);
	const base = detail.data?.base_uom;

	React.useEffect(() => {
		if (!value && base) onChange(base.id);
	}, [value, base, onChange]);

	const options = units.map((u) => ({
		value: u.uom.id,
		label: `${u.uom.code} — ${u.uom.name}`,
		hint:
			u.source === "BASE"
				? "Đơn vị chính"
				: `= ${formatNumber(u.factor_to_base)} ${base?.code ?? ""}`,
	}));
	// Chưa tải xong: vẫn hiện nhãn đơn vị đang lưu
	if (current && !options.some((o) => o.value === current.id))
		options.push({ value: current.id, label: current.code, hint: "" });

	return (
		<>
			<Select<string | null>
				value={value || null}
				onValueChange={(next) => onChange(next ?? "")}
				items={options}
				disabled={!itemId}
			>
				<SelectTrigger id={id} className="w-full" aria-invalid={invalid}>
					<SelectValue
						placeholder={
							!itemId
								? "Chọn hàng trước"
								: detail.isPending
									? "Đang tải..."
									: "Chọn đơn vị"
						}
					/>
				</SelectTrigger>
				<SelectContent>
					{options.map((o) => (
						<SelectItem key={o.value} value={o.value}>
							<span className="flex w-full justify-between gap-4">
								<span>{o.label}</span>
								<span className="text-xs text-muted-foreground">{o.hint}</span>
							</span>
						</SelectItem>
					))}
				</SelectContent>
			</Select>
			{detail.isError && (
				<FieldDescription className="text-destructive">
					{getErrorMessage(detail.error, "Không tải được đơn vị của hàng")}
				</FieldDescription>
			)}
		</>
	);
}

/** Thành tiền tạm tính để người nhập đối chiếu; số chính xác do BE tính khi lưu */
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
	const amount =
		Number(normalizeDecimal(qty)) * Number(normalizeDecimal(price));
	const rate = isValidDecimal(vat, VAT_LIMIT)
		? Number(normalizeDecimal(vat))
		: 0;
	const vatAmount = (amount * rate) / 100;
	return (
		<div className="rounded-2xl bg-muted/50 px-4 py-3 text-sm">
			<div className="flex justify-between">
				<span className="text-muted-foreground">Thành tiền (tạm tính)</span>
				<span>{formatMoney(amount.toFixed(2), currency)}</span>
			</div>
			{rate > 0 && (
				<div className="flex justify-between">
					<span className="text-muted-foreground">
						VAT {formatNumber(rate)}%
					</span>
					<span>{formatMoney(vatAmount.toFixed(2), currency)}</span>
				</div>
			)}
			<div className="flex justify-between font-medium">
				<span>Cộng</span>
				<span>{formatMoney((amount + vatAmount).toFixed(2), currency)}</span>
			</div>
		</div>
	);
}
