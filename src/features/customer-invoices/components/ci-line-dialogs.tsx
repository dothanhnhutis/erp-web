import { useForm, useStore } from "@tanstack/react-form";
import * as z from "zod";
import type {
	CustomerInvoiceDetail,
	CustomerInvoiceLine,
	UpdateCustomerInvoiceLineInput,
} from "#/api/customer-invoice-api";
import globalServices from "#/api/global";
import { CodeName } from "#/components/common/code-name";
import {
	EntityCombobox,
	type EntityComboboxProps,
} from "#/components/common/entity-combobox";
import { FormDialog } from "#/components/common/form-dialog";
import {
	FormField,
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
import { useCustomerInvoiceMutations } from "../hooks";
import { fromCreditable, fromInvoiceable, type PickLine } from "../pick-lines";
import { ciKeys } from "../queries";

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
	const rate = dec.str(normalizeDecimal(vat));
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

type LineValues = {
	qty: string;
	unit_price: string;
	vat_rate_pct: string;
	notes: string;
};

function linePatch(line: CustomerInvoiceLine, value: LineValues) {
	const patch: UpdateCustomerInvoiceLineInput = {};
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

function SourceLineCombobox({
	invoice,
	excludeIds,
	...props
}: Pick<
	EntityComboboxProps<PickLine>,
	"value" | "onChange" | "id" | "invalid"
> & {
	invoice: CustomerInvoiceDetail;
	excludeIds: string[];
}) {
	const credit = invoice.kind === "CREDIT_NOTE";
	const originalId = invoice.original_invoice?.id ?? "";
	return (
		<EntityCombobox<PickLine>
			{...props}
			placeholder={
				credit
					? "Tìm số phiếu trả, mã hàng..."
					: "Tìm số phiếu xuất, đơn bán, mã hàng..."
			}
			queryKey={
				credit
					? [...ciKeys.creditable(originalId), "picker"]
					: [...ciKeys.invoiceable(), "picker", invoice.customer.id]
			}
			queryFn={async (q) => {
				if (!credit)
					return (
						await globalServices.customerInvoice.invoiceable({
							customer_id: invoice.customer.id,
							q: q || undefined,
						})
					).map(fromInvoiceable);
				const term = q.toLocaleLowerCase("vi-VN");
				return (await globalServices.customerInvoice.creditable(originalId))
					.map(fromCreditable)
					.filter((l) =>
						`${l.docNumber} ${l.itemCode} ${l.itemName} ${l.lotCode ?? ""}`
							.toLocaleLowerCase("vi-VN")
							.includes(term),
					);
			}}
			getId={(x) => x.id}
			getLabel={(x) => x.itemName}
			getCode={(x) => `${x.itemCode} · ${x.docNumber} #${x.lineNo}`}
			isItemDisabled={(x) =>
				excludeIds.includes(x.id) ||
				(!!x.currency && x.currency !== invoice.currency)
			}
			renderItem={(x) => (
				<span className="flex w-full items-baseline justify-between gap-3">
					<span className="flex min-w-0 flex-col">
						<CodeName name={x.itemName} code={x.itemCode} />
						<span className="font-mono text-xs text-muted-foreground">
							{x.docNumber} #{x.lineNo}
							{x.orderNumber && ` · ${x.orderNumber}`}
							{x.lotCode && ` · ${x.lotCode}`}
							{excludeIds.includes(x.id) && " · đã có trong chứng từ"}
							{x.currency &&
								x.currency !== invoice.currency &&
								` · tiền ${x.currency}`}
						</span>
					</span>
					<span className="shrink-0 text-right text-xs whitespace-nowrap text-muted-foreground">
						Còn {formatNumber(x.remainingQty)} {x.uomCode}
						<span className="block">
							{x.unitPrice === null
								? "Chưa có giá"
								: `${formatPrice(x.unitPrice, invoice.currency)} / ${x.uomCode}`}
						</span>
					</span>
				</span>
			)}
		/>
	);
}

const goodsSchema = z
	.object({
		source: z.custom<PickLine | null>(),
		qty: qtySchema,
		unit_price: optionalDecimalSchema(PRICE_LIMIT, PRICE_MESSAGE),
		vat_rate_pct: vatSchema,
		notes: notesSchema,
	})
	.superRefine((v, ctx) => {
		if (v.source && dec.gt(v.qty, v.source.remainingQty))
			ctx.addIssue({
				code: "custom",
				path: ["qty"],
				message: `Vượt lượng còn được lập (${formatNumber(v.source.remainingQty)} ${v.source.uomCode})`,
			});
		if (v.source && v.source.unitPrice === null && !v.unit_price.trim())
			ctx.addIssue({
				code: "custom",
				path: ["unit_price"],
				message: "Dòng xuất không theo đơn bán, vui lòng nhập đơn giá",
			});
	});

export function CiGoodsLineDialog({
	open,
	onOpenChange,
	invoice,
	line,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	invoice: CustomerInvoiceDetail;
	line?: CustomerInvoiceLine;
}) {
	const { addLine, updateLine } = useCustomerInvoiceMutations(invoice.id);
	const credit = invoice.kind === "CREDIT_NOTE";
	const sourceKey = credit ? "return_line_id" : "issue_line_id";
	const excludeIds = invoice.lines.flatMap((l) => {
		const ref = credit ? l.return_line : l.issue_line;
		return ref ? [ref.id] : [];
	});

	const form = useForm({
		defaultValues: {
			source: null as PickLine | null,
			qty: line?.qty ?? "",
			unit_price: line?.unit_price ?? "",
			vat_rate_pct: line?.vat_rate_pct ?? "",
			notes: line?.notes ?? "",
		},
		validators: {
			onSubmit: line
				? goodsSchema
				: goodsSchema.refine((v) => !!v.source, {
						path: ["source"],
						message: credit
							? "Vui lòng chọn dòng hàng khách trả"
							: "Vui lòng chọn dòng phiếu xuất",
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
					const source = value.source as PickLine;
					await addLine.mutateAsync({
						[sourceKey]: source.id,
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

	const picked = useStore(form.store, (s) => s.values.source);
	const preview = useStore(form.store, (s) => s.values);
	const uom = line?.uom_code ?? picked?.uomCode;
	const ref = credit ? line?.return_line : line?.issue_line;

	return (
		<FormDialog
			open={open}
			onOpenChange={onOpenChange}
			form={form}
			title={line ? `Sửa dòng ${line.line_no}` : "Thêm dòng hàng"}
			description={
				line
					? "Muốn đổi dòng nguồn: xoá dòng này rồi thêm lại."
					: credit
						? "Chọn dòng phiếu khách trả hàng đã ghi sổ thuộc hoá đơn gốc, còn chưa điều chỉnh."
						: "Chọn dòng phiếu xuất bán đã ghi sổ của khách này, còn chưa lập hoá đơn."
			}
			submitLabel={line ? "Lưu" : "Thêm dòng"}
			className="sm:max-w-2xl"
		>
			{line ? (
				<dl className="grid gap-3 rounded-2xl border p-3 text-sm sm:grid-cols-2">
					<InfoItem label="Hàng hoá">
						{line.item ? (
							<CodeName name={line.item.name} code={line.item.code} />
						) : (
							"—"
						)}
					</InfoItem>
					<InfoItem label={credit ? "Phiếu trả" : "Phiếu xuất"}>
						<span className="font-mono">
							{line.return_line
								? `${line.return_line.return_number} #${line.return_line.line_no}`
								: line.issue_line
									? `${line.issue_line.issue_number} #${line.issue_line.line_no}`
									: "—"}
						</span>
						{line.sales_order && ` · ${line.sales_order.so_number}`}
					</InfoItem>
					{ref?.lot_code && <InfoItem label="Lô">{ref.lot_code}</InfoItem>}
				</dl>
			) : (
				<form.Field
					name="source"
					listeners={{
						onChange: ({ value }) => {
							if (!value) return;
							form.setFieldValue("qty", value.remainingQty);
							form.setFieldValue("unit_price", "");
							form.setFieldValue("vat_rate_pct", "");
						},
					}}
				>
					{(field) => (
						<FormField
							field={field}
							label={credit ? "Dòng hàng khách trả" : "Dòng phiếu xuất"}
							required
						>
							<SourceLineCombobox
								id={field.name}
								invoice={invoice}
								excludeIds={excludeIds}
								value={field.state.value}
								onChange={field.handleChange}
								invalid={field.state.meta.errors.length > 0}
							/>
						</FormField>
					)}
				</form.Field>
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
							required={!!line || picked?.unitPrice === null}
							inputMode="decimal"
							suffix={invoice.currency}
							placeholder={
								picked?.unitPrice ? formatNumber(picked.unitPrice) : undefined
							}
							description={
								line || !picked || picked.unitPrice === null
									? undefined
									: credit
										? "Trống = đơn giá hoá đơn gốc."
										: "Trống = đơn giá đơn bán."
							}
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
							placeholder={picked ? formatNumber(picked.vatRate) : undefined}
							description={
								line || !picked
									? undefined
									: credit
										? "Trống = VAT hoá đơn gốc."
										: "Trống = VAT đơn bán."
							}
						/>
					)}
				</form.Field>
			</div>
			<AmountPreview
				qty={preview.qty}
				price={preview.unit_price || picked?.unitPrice || ""}
				vat={preview.vat_rate_pct || picked?.vatRate || ""}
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

const otherSchema = z.object({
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

export function CiOtherLineDialog({
	open,
	onOpenChange,
	invoice,
	line,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	invoice: CustomerInvoiceDetail;
	line?: CustomerInvoiceLine;
}) {
	const { addLine, updateLine } = useCustomerInvoiceMutations(invoice.id);
	const credit = invoice.kind === "CREDIT_NOTE";

	const form = useForm({
		defaultValues: {
			description: line?.description ?? "",
			qty: line?.qty ?? "1",
			unit_price: line?.unit_price ?? "",
			vat_rate_pct: line?.vat_rate_pct ?? "",
			notes: line?.notes ?? "",
		},
		validators: { onSubmit: otherSchema },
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
						line_type: "OTHER",
						description: value.description.trim(),
						qty: normalizeDecimal(value.qty),
						unit_price: normalizeDecimal(value.unit_price),
						vat_rate_pct: toOptionalDecimal(value.vat_rate_pct),
						notes: value.notes.trim() || undefined,
					});
					toast.add({ type: "success", title: "Đã thêm dòng" });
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
			title={
				line
					? `Sửa dòng ${line.line_no}`
					: credit
						? "Thêm dòng giảm giá"
						: "Thêm dòng khác"
			}
			description={
				credit
					? "Khoản giảm giá, chiết khấu cho hoá đơn gốc không gắn với hàng trả."
					: "Phí vận chuyển, phí dịch vụ hoặc khoản khác tính cho khách."
			}
			submitLabel={line ? "Lưu" : "Thêm dòng"}
			className="sm:max-w-xl"
		>
			<form.Field name="description">
				{(field) => (
					<TextFormField
						field={field}
						label="Nội dung"
						required
						maxLength={255}
						placeholder={
							credit ? "VD: Giảm giá theo thoả thuận" : "VD: Phí vận chuyển"
						}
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
