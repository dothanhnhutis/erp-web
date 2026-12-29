import { useForm, useStore } from "@tanstack/react-form";
import * as z from "zod";
import type {
	UninvoicedLine,
	UpdateInvoiceLineInput,
	VendorInvoiceDetail,
	VendorInvoiceLine,
} from "#/api/vendor-invoice-api";
import { CodeName } from "#/components/common/code-name";
import { FormDialog } from "#/components/common/form-dialog";
import {
	FormField,
	SelectFormField,
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import { InfoItem } from "#/components/common/info-item";
import { toast } from "#/components/ui/toast";
import {
	PRICE_LIMIT,
	QTY_LIMIT,
	VAT_LIMIT,
} from "#/features/purchase-orders/constants";
import { dec } from "#/lib/decimal";
import { applyServerErrors } from "#/lib/form-errors";
import { formatMoney, formatNumber, formatPrice } from "#/lib/format";
import {
	decimalSchema,
	isValidDecimal,
	normalizeDecimal,
	optionalDecimalSchema,
	optionalTextSchema,
	sameDecimal,
	toOptionalDecimal,
} from "#/lib/master-data";
import { priceGapWarning } from "#/lib/price-gap";
import { chargeTypeOptions } from "../constants";
import { useVendorInvoiceMutations } from "../hooks";
import { UninvoicedLineCombobox } from "./uninvoiced-line-combobox";

const qtySchema = decimalSchema(
	QTY_LIMIT,
	"Số lượng phải lớn hơn 0, tối đa 12 chữ số phần nguyên và 3 chữ số thập phân",
);
const PRICE_MESSAGE =
	"Đơn giá phải từ 0 trở lên, tối đa 11 chữ số phần nguyên và 4 chữ số thập phân";
const vatSchema = optionalDecimalSchema(
	VAT_LIMIT,
	"Thuế suất VAT phải từ 0 đến 100, tối đa 2 chữ số thập phân",
).refine((v) => !v.trim() || dec.lte(v, 100), "Thuế suất VAT tối đa 100%");
const notesSchema = optionalTextSchema(500, "Ghi chú dòng");

function AmountPreview({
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
	const q = normalizeDecimal(qty);
	const p = normalizeDecimal(price);
	if (!isValidDecimal(q, QTY_LIMIT) || !isValidDecimal(p, PRICE_LIMIT))
		return null;
	const amount = dec.mul(q, p, 2);
	const rate = dec.str(vat);
	return (
		<p className="text-right text-sm text-muted-foreground">
			Thành tiền{" "}
			<span className="font-medium text-foreground">
				{formatMoney(amount, currency)}
			</span>
			{dec.sign(rate) > 0 && (
				<>
					{" "}
					· cộng VAT {formatNumber(rate)}%:{" "}
					<span className="font-medium text-foreground">
						{formatMoney(
							dec.add(amount, dec.div(dec.mul(amount, rate), 100, 2)),
							currency,
						)}
					</span>
				</>
			)}
		</p>
	);
}

function linePatch(
	line: VendorInvoiceLine,
	value: {
		qty: string;
		unit_price: string;
		vat_rate_pct: string;
		notes: string;
	},
) {
	const patch: UpdateInvoiceLineInput = {};
	const qty = normalizeDecimal(value.qty);
	if (!sameDecimal(qty, line.qty)) patch.qty = qty;
	const price = normalizeDecimal(value.unit_price);
	if (price && !sameDecimal(price, line.unit_price)) patch.unit_price = price;
	const vat = normalizeDecimal(value.vat_rate_pct) || "0";
	if (!sameDecimal(vat, line.vat_rate_pct)) patch.vat_rate_pct = vat;
	if (value.notes.trim() !== (line.notes ?? ""))
		patch.notes = value.notes.trim();
	return patch;
}

const goodsSchema = z
	.object({
		gr_line: z.custom<UninvoicedLine | null>(),
		qty: qtySchema,
		unit_price: optionalDecimalSchema(PRICE_LIMIT, PRICE_MESSAGE),
		vat_rate_pct: vatSchema,
		notes: notesSchema,
	})
	.superRefine((v, ctx) => {
		if (v.gr_line && dec.gt(v.qty, v.gr_line.remaining_qty))
			ctx.addIssue({
				code: "custom",
				path: ["qty"],
				message: `Vượt lượng còn chưa lập hoá đơn (${formatNumber(v.gr_line.remaining_qty)} ${v.gr_line.uom_code})`,
			});
	});

export function ViGoodsLineDialog({
	open,
	onOpenChange,
	invoice,
	line,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	invoice: VendorInvoiceDetail;
	line?: VendorInvoiceLine;
}) {
	const { addLine, updateLine } = useVendorInvoiceMutations(invoice.id);
	const excludeIds = invoice.lines.flatMap((l) =>
		l.gr_line ? [l.gr_line.id] : [],
	);

	const form = useForm({
		defaultValues: {
			gr_line: null as UninvoicedLine | null,
			qty: line?.qty ?? "",
			unit_price: line?.unit_price ?? "",
			vat_rate_pct: line?.vat_rate_pct ?? "",
			notes: line?.notes ?? "",
		},
		validators: {
			onSubmit: line
				? goodsSchema
				: goodsSchema.refine((v) => !!v.gr_line, {
						path: ["gr_line"],
						message: "Vui lòng chọn dòng phiếu nhập",
					}),
		},
		onSubmit: async ({ value }) => {
			try {
				if (line) {
					const patch = linePatch(line, value);
					if (Object.keys(patch).length > 0)
						await updateLine.mutateAsync({ lineId: line.id, input: patch });
					toast.add({ type: "success", title: "Đã cập nhật dòng" });
				} else {
					await addLine.mutateAsync({
						gr_line_id: (value.gr_line as UninvoicedLine).gr_line_id,
						qty: normalizeDecimal(value.qty),
						unit_price: toOptionalDecimal(value.unit_price),
						vat_rate_pct: toOptionalDecimal(value.vat_rate_pct),
						notes: value.notes.trim() || undefined,
					});
					toast.add({ type: "success", title: "Đã thêm dòng hàng" });
				}
				onOpenChange(false);
				form.reset();
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});

	const picked = useStore(form.store, (s) => s.values.gr_line);
	const preview = useStore(form.store, (s) => s.values);
	const uom = line?.uom_code ?? picked?.uom_code;

	return (
		<FormDialog
			open={open}
			onOpenChange={onOpenChange}
			form={form}
			title={line ? `Sửa dòng ${line.line_no}` : "Thêm dòng hàng"}
			description={
				line
					? "Muốn đổi dòng phiếu nhập: xoá dòng này rồi thêm lại."
					: "Chọn dòng phiếu nhập theo PO đã ghi sổ của NCC này, còn hàng chưa lập hoá đơn."
			}
			submitLabel={line ? "Lưu" : "Thêm dòng"}
			className="sm:max-w-2xl"
		>
			{line?.gr_line ? (
				<dl className="grid gap-3 rounded-2xl border p-3 text-sm sm:grid-cols-2">
					<InfoItem label="Hàng hoá">
						{line.item ? (
							<CodeName name={line.item.name} code={line.item.code} />
						) : (
							"—"
						)}
					</InfoItem>
					<InfoItem label="Phiếu nhập">
						<span className="font-mono">
							{line.gr_line.gr_number} #{line.gr_line.line_no}
						</span>
						{line.gr_line.po_number && ` · ${line.gr_line.po_number}`}
					</InfoItem>
					<InfoItem label="Đã nhận">
						{formatNumber(line.gr_line.received_qty)} {line.uom_code}
					</InfoItem>
					<InfoItem label="Đơn giá phiếu nhập">
						{formatPrice(line.gr_line.unit_cost, invoice.currency)}
					</InfoItem>
					<InfoItem label="Đơn giá đơn mua">
						{formatPrice(line.gr_line.po_unit_price, invoice.currency)}
					</InfoItem>
				</dl>
			) : (
				<form.Field
					name="gr_line"
					listeners={{
						onChange: ({ value }) => {
							if (!value) return;
							form.setFieldValue("qty", value.remaining_qty);
							form.setFieldValue("unit_price", "");
						},
					}}
				>
					{(field) => (
						<FormField field={field} label="Dòng phiếu nhập" required>
							<UninvoicedLineCombobox
								id={field.name}
								vendorId={invoice.vendor.id}
								currency={invoice.currency}
								excludeIds={excludeIds}
								value={field.state.value}
								onChange={field.handleChange}
								invalid={field.state.meta.errors.length > 0}
							/>
						</FormField>
					)}
				</form.Field>
			)}
			{picked && (
				<dl className="grid gap-3 rounded-2xl border p-3 text-sm sm:grid-cols-2">
					<InfoItem label="Đã nhận">
						{formatNumber(picked.received_qty)} {picked.uom_code}
					</InfoItem>
					<InfoItem label="Đã lập hoá đơn khác">
						{formatNumber(picked.invoiced_qty)} {picked.uom_code}
					</InfoItem>
					<InfoItem label="Đơn giá phiếu nhập">
						{formatPrice(picked.unit_cost, picked.currency)}
					</InfoItem>
					<InfoItem label="Đơn giá đơn mua">
						{formatPrice(picked.po_unit_price, picked.currency)}
					</InfoItem>
				</dl>
			)}

			<div className="grid gap-4 sm:grid-cols-3">
				<form.Field name="qty">
					{(field) => (
						<TextFormField
							field={field}
							label="Số lượng"
							required
							inputMode="decimal"
							suffix={uom}
						/>
					)}
				</form.Field>
				<form.Field name="unit_price">
					{(field) => (
						<TextFormField
							field={field}
							label="Đơn giá (chưa VAT)"
							required={!!line}
							inputMode="decimal"
							suffix={invoice.currency}
							placeholder={picked ? formatNumber(picked.unit_cost) : undefined}
							description={line ? undefined : "Trống = đơn giá phiếu nhập."}
							warning={priceGapWarning(
								field.state.value || picked?.unit_cost || "",
								[
									{
										label: "giá đơn mua",
										price:
											line?.gr_line?.po_unit_price ?? picked?.po_unit_price,
									},
									{
										label: "giá phiếu nhập",
										price: line?.gr_line?.unit_cost ?? picked?.unit_cost,
									},
								],
								invoice.currency,
							)}
						/>
					)}
				</form.Field>
				<form.Field name="vat_rate_pct">
					{(field) => (
						<TextFormField
							field={field}
							label="Thuế suất VAT"
							inputMode="decimal"
							suffix="%"
							description={line ? undefined : "Trống = VAT dòng PO."}
						/>
					)}
				</form.Field>
			</div>
			<AmountPreview
				qty={preview.qty}
				price={preview.unit_price || picked?.unit_cost || ""}
				vat={preview.vat_rate_pct}
				currency={invoice.currency}
			/>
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

const chargeSchema = z.object({
	line_type: z.string(),
	description: z
		.string()
		.trim()
		.min(1, "Vui lòng nhập nội dung")
		.max(255, "Nội dung tối đa 255 ký tự"),
	qty: qtySchema,
	unit_price: decimalSchema(PRICE_LIMIT, PRICE_MESSAGE),
	vat_rate_pct: vatSchema,
	notes: notesSchema,
});

export function ViChargeLineDialog({
	open,
	onOpenChange,
	invoice,
	line,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	invoice: VendorInvoiceDetail;
	line?: VendorInvoiceLine;
}) {
	const { addLine, updateLine } = useVendorInvoiceMutations(invoice.id);

	const form = useForm({
		defaultValues: {
			line_type: (line?.line_type ?? "FREIGHT") as string,
			description: line?.description ?? "",
			qty: line?.qty ?? "1",
			unit_price: line?.unit_price ?? "",
			vat_rate_pct: line?.vat_rate_pct ?? "",
			notes: line?.notes ?? "",
		},
		validators: { onSubmit: chargeSchema },
		onSubmit: async ({ value }) => {
			try {
				if (line) {
					const patch = linePatch(line, value);
					if (value.description.trim() !== (line.description ?? ""))
						patch.description = value.description.trim();
					if (Object.keys(patch).length > 0)
						await updateLine.mutateAsync({ lineId: line.id, input: patch });
					toast.add({ type: "success", title: "Đã cập nhật dòng" });
				} else {
					await addLine.mutateAsync({
						line_type: value.line_type as "FREIGHT" | "OTHER",
						description: value.description.trim(),
						qty: normalizeDecimal(value.qty),
						unit_price: normalizeDecimal(value.unit_price),
						vat_rate_pct: toOptionalDecimal(value.vat_rate_pct),
						notes: value.notes.trim() || undefined,
					});
					toast.add({ type: "success", title: "Đã thêm dòng phí" });
				}
				onOpenChange(false);
				form.reset();
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});

	const preview = useStore(form.store, (s) => s.values);

	return (
		<FormDialog
			open={open}
			onOpenChange={onOpenChange}
			form={form}
			title={line ? `Sửa dòng ${line.line_no}` : "Thêm dòng phí"}
			description="Phí vào giá vốn được phân bổ cho các dòng hàng theo giá trị khi ghi sổ."
			submitLabel={line ? "Lưu" : "Thêm dòng"}
			className="sm:max-w-xl"
		>
			<form.Field name="line_type">
				{(field) => (
					<SelectFormField
						field={field}
						label="Loại phí"
						required
						options={chargeTypeOptions}
						disabled={!!line}
					/>
				)}
			</form.Field>
			<form.Field name="description">
				{(field) => (
					<TextFormField
						field={field}
						label="Nội dung"
						required
						maxLength={255}
						placeholder="VD: Cước vận chuyển"
					/>
				)}
			</form.Field>
			<div className="grid gap-4 sm:grid-cols-3">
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
				<form.Field name="unit_price">
					{(field) => (
						<TextFormField
							field={field}
							label="Đơn giá (chưa VAT)"
							required
							inputMode="decimal"
							suffix={invoice.currency}
						/>
					)}
				</form.Field>
				<form.Field name="vat_rate_pct">
					{(field) => (
						<TextFormField
							field={field}
							label="Thuế suất VAT"
							inputMode="decimal"
							suffix="%"
						/>
					)}
				</form.Field>
			</div>
			<AmountPreview
				qty={preview.qty}
				price={preview.unit_price}
				vat={preview.vat_rate_pct}
				currency={invoice.currency}
			/>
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
