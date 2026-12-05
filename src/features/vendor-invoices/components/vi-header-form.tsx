import { useForm } from "@tanstack/react-form";
import * as z from "zod";
import type { Currency } from "#/api/types";
import type {
	UpdateVendorInvoiceInput,
	VendorInvoiceDetail,
} from "#/api/vendor-invoice-api";
import { CardForm } from "#/components/common/card-form";
import {
	SelectFormField,
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import { InfoCard } from "#/components/common/info-list";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { FieldGroup } from "#/components/ui/field";
import { Spinner } from "#/components/ui/spinner";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import { currencyOptions } from "#/features/purchase-orders/constants";
import { applyServerErrors } from "#/lib/form-errors";
import { formatDate, formatNumber } from "#/lib/format";
import { normalizeDecimal, sameDecimal } from "#/lib/master-data";
import { useVendorInvoiceMutations } from "../hooks";
import { invoiceHeaderFields, refineInvoiceHeader } from "../schema";

const schema = z.object(invoiceHeaderFields).superRefine(refineInvoiceHeader);

/**
 * Phần đầu hoá đơn (trang chi tiết).
 * Nháp: sửa mọi trường (loại tiền khoá khi đã có dòng). Chờ duyệt / đã ghi sổ: chỉ ngày nhận,
 * hạn thanh toán, ghi chú. Đã huỷ: chỉ xem.
 */
export function ViHeaderForm({ invoice }: { invoice: VendorInvoiceDetail }) {
	const canSave = usePermission("VENDOR_INVOICE_UPDATE");
	const { update } = useVendorInvoiceMutations(invoice.id);
	const isDraft = invoice.status === "DRAFT";
	const editable = canSave && invoice.status !== "CANCELLED";
	const draftOnly = !canSave || !isDraft;
	const currencyLocked = draftOnly || invoice.lines.length > 0;

	const form = useForm({
		defaultValues: {
			series: invoice.series ?? "",
			number: invoice.number,
			invoice_date: invoice.invoice_date,
			received_date: invoice.received_date ?? "",
			due_date: invoice.due_date ?? "",
			currency: invoice.currency as string,
			exchange_rate: invoice.currency === "USD" ? invoice.exchange_rate : "",
			notes: invoice.notes ?? "",
		},
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			const patch: UpdateVendorInvoiceInput = {};
			if ((value.received_date || null) !== invoice.received_date)
				patch.received_date = value.received_date || null;
			if ((value.due_date || null) !== invoice.due_date)
				patch.due_date = value.due_date || null;
			if (value.notes.trim() !== (invoice.notes ?? ""))
				patch.notes = value.notes.trim();

			if (isDraft) {
				if (value.series.trim() !== (invoice.series ?? ""))
					patch.series = value.series.trim();
				if (value.number.trim() !== invoice.number)
					patch.number = value.number.trim();
				if (value.invoice_date !== invoice.invoice_date)
					patch.invoice_date = value.invoice_date;
				const currency = value.currency as Currency;
				if (currency !== invoice.currency) patch.currency = currency;
				if (currency === "USD") {
					const rate = normalizeDecimal(value.exchange_rate);
					// Đổi sang USD phải gửi kèm tỉ giá
					if (
						currency !== invoice.currency ||
						!sameDecimal(rate, invoice.exchange_rate)
					)
						patch.exchange_rate = rate;
				}
			}
			if (Object.keys(patch).length === 0) return;
			try {
				await update.mutateAsync(patch);
				toast.add({ type: "success", title: "Đã cập nhật hoá đơn" });
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});

	// Không sửa được (đã ghi sổ / đã huỷ / không có quyền): xem gọn, không hiện form khoá
	if (invoice && !editable)
		return (
			<InfoCard
				title="Thông tin hoá đơn"
				items={[
					{ label: "Ký hiệu", value: invoice.series },
					{ label: "Số hoá đơn", value: invoice.number },
					{ label: "Ngày hoá đơn", value: formatDate(invoice.invoice_date) },
					{
						label: "Ngày nhận hoá đơn",
						value: formatDate(invoice.received_date),
					},
					{ label: "Hạn thanh toán", value: formatDate(invoice.due_date) },
					{ label: "Loại tiền", value: invoice.currency },
					invoice.currency !== "VND" && {
						label: "Tỉ giá",
						value: formatNumber(invoice.exchange_rate),
					},
					{ label: "Ghi chú", value: invoice.notes, wide: true },
				]}
			/>
		);

	return (
		<Card>
			<CardHeader>
				<CardTitle>Thông tin hoá đơn</CardTitle>
				{!isDraft && invoice.status !== "CANCELLED" && (
					<CardDescription>
						Hoá đơn chờ duyệt / đã ghi sổ chỉ sửa được ngày nhận, hạn thanh toán
						và ghi chú.
					</CardDescription>
				)}
			</CardHeader>
			<CardForm onSubmit={() => form.handleSubmit()}>
				<CardContent>
					<FieldGroup>
						<div className="grid gap-4 sm:grid-cols-3">
							<form.Field name="series">
								{(field) => (
									<TextFormField
										field={field}
										label="Ký hiệu"
										maxLength={20}
										disabled={draftOnly}
									/>
								)}
							</form.Field>
							<form.Field name="number">
								{(field) => (
									<TextFormField
										field={field}
										label="Số hoá đơn"
										required
										maxLength={50}
										disabled={draftOnly}
									/>
								)}
							</form.Field>
							<form.Field name="invoice_date">
								{(field) => (
									<TextFormField
										field={field}
										label="Ngày hoá đơn"
										type="date"
										required
										disabled={draftOnly}
									/>
								)}
							</form.Field>
						</div>
						<div className="grid gap-4 sm:grid-cols-2">
							<form.Field name="received_date">
								{(field) => (
									<TextFormField
										field={field}
										label="Ngày nhận hoá đơn"
										type="date"
										disabled={!editable}
									/>
								)}
							</form.Field>
							<form.Field name="due_date">
								{(field) => (
									<TextFormField
										field={field}
										label="Hạn thanh toán"
										type="date"
										disabled={!editable}
									/>
								)}
							</form.Field>
						</div>
						<div className="grid gap-4 sm:grid-cols-2">
							<form.Field name="currency">
								{(field) => (
									<SelectFormField
										field={field}
										label="Loại tiền"
										options={currencyOptions}
										disabled={currencyLocked}
										description={
											isDraft && invoice.lines.length > 0
												? "Chỉ đổi được khi hoá đơn chưa có dòng."
												: undefined
										}
									/>
								)}
							</form.Field>
							<form.Subscribe selector={(s) => s.values.currency}>
								{(currency) =>
									currency === "USD" && (
										<form.Field name="exchange_rate">
											{(field) => (
												<TextFormField
													field={field}
													label="Tỉ giá"
													required
													inputMode="decimal"
													suffix="VND / USD"
													disabled={draftOnly}
												/>
											)}
										</form.Field>
									)
								}
							</form.Subscribe>
						</div>
						<form.Field name="notes">
							{(field) => (
								<TextareaFormField
									field={field}
									label="Ghi chú"
									maxLength={2000}
									disabled={!editable}
								/>
							)}
						</form.Field>
					</FieldGroup>
				</CardContent>
				{editable && (
					<CardFooter className="justify-end gap-2">
						<form.Subscribe
							selector={(s) => [s.isDirty, s.isSubmitting] as const}
						>
							{([isDirty, isSubmitting]) => (
								<>
									<Button
										variant="outline"
										disabled={!isDirty || isSubmitting}
										onClick={() => form.reset()}
									>
										Hoàn tác
									</Button>
									<Button type="submit" disabled={!isDirty || isSubmitting}>
										{isSubmitting && <Spinner />}
										Lưu thay đổi
									</Button>
								</>
							)}
						</form.Subscribe>
					</CardFooter>
				)}
			</CardForm>
		</Card>
	);
}
