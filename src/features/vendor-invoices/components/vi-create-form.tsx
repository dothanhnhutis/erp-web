import { useForm } from "@tanstack/react-form";
import { useNavigate } from "@tanstack/react-router";
import * as z from "zod";
import type { Currency } from "#/api/types";
import type { VendorRef } from "#/api/vendor-api";
import {
	FormField,
	SelectFormField,
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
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
import { currencyOptions } from "#/features/purchase-orders/constants";
import { VendorCombobox } from "#/features/vendors/components/vendor-combobox";
import { applyServerErrors } from "#/lib/form-errors";
import { todayVN } from "#/lib/format";
import { normalizeDecimal } from "#/lib/master-data";
import { MAX_PREFILL_RECEIPTS } from "../constants";
import { useCreateVendorInvoice } from "../hooks";
import { invoiceHeaderFields, refineInvoiceHeader } from "../schema";
import { UninvoicedGrChecklist } from "./uninvoiced-gr-checklist";

/** Lựa chọn "loại tiền theo phiếu nhập" (không gửi `currency`) */
const GR_CURRENCY = "GR";

const schema = z
	.object({
		vendor: z.custom<VendorRef | null>(),
		gr_ids: z
			.array(z.string())
			.max(
				MAX_PREFILL_RECEIPTS,
				`Tối đa ${MAX_PREFILL_RECEIPTS} phiếu nhập mỗi lần điền sẵn`,
			),
		...invoiceHeaderFields,
	})
	.superRefine((v, ctx) => {
		if (!v.vendor)
			ctx.addIssue({
				code: "custom",
				path: ["vendor"],
				message: "Vui lòng chọn nhà cung cấp",
			});
		refineInvoiceHeader(v, ctx);
	});

/**
 * Tạo hoá đơn NCC nháp. Chọn NCC → tick các phiếu nhập còn hàng chưa lập hoá đơn để BE
 * điền sẵn dòng hàng (lượng còn lại, đơn giá phiếu nhập, VAT dòng PO); không chọn thì
 * thêm dòng ở trang chi tiết.
 */
export function ViCreateForm({
	initialVendor,
	initialGrIds = [],
}: {
	initialVendor?: VendorRef;
	initialGrIds?: string[];
}) {
	const navigate = useNavigate();
	const create = useCreateVendorInvoice();

	const form = useForm({
		defaultValues: {
			vendor: (initialVendor ?? null) as VendorRef | null,
			gr_ids: initialGrIds,
			series: "",
			number: "",
			invoice_date: todayVN(),
			received_date: todayVN(),
			due_date: "",
			currency: (initialGrIds.length > 0 ? GR_CURRENCY : "VND") as string,
			exchange_rate: "",
			notes: "",
		},
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			const prefill = value.gr_ids.length > 0;
			const currency =
				value.currency === GR_CURRENCY
					? undefined
					: (value.currency as Currency);
			try {
				const { data } = await create.mutateAsync({
					vendor_id: (value.vendor as VendorRef).id,
					series: value.series.trim() || undefined,
					number: value.number.trim(),
					invoice_date: value.invoice_date,
					received_date: value.received_date || undefined,
					due_date: value.due_date || undefined,
					currency,
					exchange_rate:
						currency === "USD"
							? normalizeDecimal(value.exchange_rate)
							: undefined,
					notes: value.notes.trim() || undefined,
					gr_ids: prefill ? value.gr_ids : undefined,
				});
				toast.add({
					type: "success",
					title: `Đã tạo hoá đơn ${data.invoice_number}`,
					description: prefill
						? `${data.lines.length} dòng hàng được điền sẵn. Sửa lượng / đơn giá theo hoá đơn giấy, thêm dòng phí nếu có rồi gửi ghi sổ.`
						: "Thêm dòng hàng / dòng phí rồi gửi ghi sổ.",
				});
				await navigate({
					to: "/vendor-invoices/$invoiceId",
					params: { invoiceId: data.id },
					replace: true,
				});
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});

	return (
		<Card>
			<CardHeader>
				<CardTitle>Thông tin hoá đơn</CardTitle>
				<CardDescription>
					Hoá đơn được tạo ở trạng thái nháp; giá vốn lô chỉ thay đổi khi ghi
					sổ.
				</CardDescription>
			</CardHeader>
			<form
				onSubmit={(e) => {
					e.preventDefault();
					e.stopPropagation();
					form.handleSubmit();
				}}
			>
				<CardContent>
					<FieldGroup>
						<form.Field
							name="vendor"
							listeners={{
								onChange: () => {
									form.setFieldValue("gr_ids", []);
									form.setFieldValue("currency", "VND");
								},
							}}
						>
							{(field) => (
								<FormField field={field} label="Nhà cung cấp" required>
									<VendorCombobox
										id={field.name}
										value={field.state.value}
										onChange={field.handleChange}
										invalid={field.state.meta.errors.length > 0}
									/>
								</FormField>
							)}
						</form.Field>

						<form.Subscribe selector={(s) => s.values.vendor?.id}>
							{(vendorId) => (
								<form.Field
									name="gr_ids"
									listeners={{
										onChange: ({ value }) => {
											const current = form.getFieldValue("currency");
											if (value.length > 0 && current === "VND")
												form.setFieldValue("currency", GR_CURRENCY);
											if (value.length === 0 && current === GR_CURRENCY)
												form.setFieldValue("currency", "VND");
										},
									}}
								>
									{(field) => (
										<FormField
											field={field}
											label="Điền sẵn từ phiếu nhập"
											description="Phiếu nhập theo PO đã ghi sổ còn hàng chưa lập hoá đơn. Bỏ trống nếu muốn tự thêm từng dòng."
										>
											<UninvoicedGrChecklist
												vendorId={vendorId}
												value={field.state.value}
												onChange={field.handleChange}
												invalid={field.state.meta.errors.length > 0}
											/>
										</FormField>
									)}
								</form.Field>
							)}
						</form.Subscribe>

						<div className="grid gap-4 sm:grid-cols-3">
							<form.Field name="series">
								{(field) => (
									<TextFormField
										field={field}
										label="Ký hiệu"
										maxLength={20}
										placeholder="VD: 1C26TAA"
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
										placeholder="VD: 00001234"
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
									/>
								)}
							</form.Field>
							<form.Field name="due_date">
								{(field) => (
									<TextFormField
										field={field}
										label="Hạn thanh toán"
										type="date"
									/>
								)}
							</form.Field>
						</div>

						<form.Subscribe selector={(s) => s.values.gr_ids.length > 0}>
							{(prefill) => (
								<div className="grid gap-4 sm:grid-cols-2">
									<form.Field name="currency">
										{(field) => (
											<SelectFormField
												field={field}
												label="Loại tiền"
												options={
													prefill
														? [
																{
																	value: GR_CURRENCY,
																	label: "Theo phiếu nhập",
																	description:
																		"Cùng loại tiền và tỉ giá với các phiếu nhập đã chọn.",
																},
																...currencyOptions,
															]
														: currencyOptions
												}
												description="Phải trùng loại tiền của phiếu nhập trên các dòng hàng."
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
															description="Tỉ giá trên hoá đơn; chênh lệch với tỉ giá phiếu nhập được tính vào giá vốn."
														/>
													)}
												</form.Field>
											)
										}
									</form.Subscribe>
								</div>
							)}
						</form.Subscribe>

						<form.Field name="notes">
							{(field) => (
								<TextareaFormField
									field={field}
									label="Ghi chú"
									maxLength={2000}
								/>
							)}
						</form.Field>
					</FieldGroup>
				</CardContent>
				<CardFooter className="justify-end">
					<form.Subscribe selector={(s) => s.isSubmitting}>
						{(isSubmitting) => (
							<Button type="submit" disabled={isSubmitting}>
								{isSubmitting && <Spinner />}
								Tạo hoá đơn nháp
							</Button>
						)}
					</form.Subscribe>
				</CardFooter>
			</form>
		</Card>
	);
}
