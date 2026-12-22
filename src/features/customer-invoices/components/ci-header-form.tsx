import { useForm } from "@tanstack/react-form";
import { useEffect } from "react";
import * as z from "zod";
import type { CustomerInvoiceDetail } from "#/api/customer-invoice-api";
import { CardForm } from "#/components/common/card-form";
import {
	SelectFormField,
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import { InfoCard } from "#/components/common/info-list";
import { OutdatedNotice } from "#/components/common/outdated-notice";
import { Button } from "#/components/ui/button";
import {
	Card,
	CardContent,
	CardFooter,
	CardHeader,
	CardTitle,
} from "#/components/ui/card";
import { FieldGroup } from "#/components/ui/field";
import { Spinner } from "#/components/ui/spinner";
import { toast } from "#/components/ui/toast";
import { usePermission } from "#/features/auth/permissions";
import { currencyOptions } from "#/features/purchase-orders/constants";
import { useDocBase, useDocSync } from "#/hooks/use-doc-sync";
import { applyServerErrors } from "#/lib/form-errors";
import { formatDate, formatMoney, formatNumber, todayVN } from "#/lib/format";
import { headerPatch, toHeaderValues } from "../ci-form";
import { useCustomerInvoiceMutations } from "../hooks";
import { ciHeaderFields, refineCiHeader } from "../schema";

export function CiHeaderForm({
	invoice,
	onDirtyChange,
}: {
	invoice: CustomerInvoiceDetail;
	onDirtyChange: (dirty: boolean) => void;
}) {
	const editable =
		usePermission("CUSTOMER_INVOICE_UPDATE") && invoice.status === "DRAFT";
	const { update } = useCustomerInvoiceMutations(invoice.id);
	const opening = invoice.kind === "OPENING";
	const credit = invoice.kind === "CREDIT_NOTE";
	const hasGoods = invoice.lines.some((l) => l.line_type === "GOODS");
	const dateLabel = opening ? "Ngày phát sinh nợ" : "Ngày hoá đơn";
	const schema = z
		.object(ciHeaderFields)
		.superRefine((v, ctx) => refineCiHeader(v, ctx, { opening }));

	const doc = useDocBase(invoice, toHeaderValues);
	const { base } = doc;
	const form = useForm({
		defaultValues: base.values,
		validators: { onSubmit: schema },
		onSubmit: async ({ value, formApi }) => {
			if (!base.doc) return;
			const input = headerPatch(value, base.doc);
			if (Object.keys(input).length === 0) {
				formApi.reset(doc.rebase(base.doc));
				return;
			}
			try {
				const { data } = await update.mutateAsync({
					revision: base.doc.revision,
					input,
				});
				formApi.reset(doc.rebase(data));
				toast.add({ type: "success", title: "Đã cập nhật chứng từ" });
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});
	const { isDirty, outdated, loadLatest } = useDocSync(form, invoice, doc);
	useEffect(() => onDirtyChange(isDirty), [isDirty, onDirtyChange]);

	if (!editable)
		return (
			<InfoCard
				title="Thông tin chứng từ"
				items={[
					{
						label: opening ? "Ký hiệu HĐ gốc" : "Ký hiệu",
						value: invoice.series,
					},
					{
						label: opening ? "Số HĐ gốc" : "Số hoá đơn",
						value: invoice.number,
					},
					{ label: dateLabel, value: formatDate(invoice.invoice_date) },
					!credit && {
						label: "Hạn thanh toán",
						value: formatDate(invoice.due_date),
					},
					{ label: "Loại tiền", value: invoice.currency },
					invoice.currency !== "VND" && {
						label: "Tỉ giá",
						value: formatNumber(invoice.exchange_rate),
					},
					invoice.currency !== "VND" && {
						label: "Quy đổi",
						value: formatMoney(invoice.total_amount_vnd, "VND"),
					},
					{ label: "Ghi chú", value: invoice.notes, wide: true },
				]}
			/>
		);

	return (
		<Card>
			<CardHeader>
				<CardTitle>Thông tin chứng từ</CardTitle>
			</CardHeader>
			<CardForm onSubmit={() => form.handleSubmit()}>
				<CardContent>
					<FieldGroup>
						{outdated && (
							<OutdatedNotice
								updatedAt={invoice.updated_at}
								onLoadLatest={loadLatest}
							/>
						)}
						<div className="grid gap-4 sm:grid-cols-2">
							<form.Field name="series">
								{(field) => (
									<TextFormField
										field={field}
										label={opening ? "Ký hiệu hoá đơn gốc" : "Ký hiệu"}
										required={!opening}
										maxLength={20}
										placeholder="VD: 1C26TAA"
									/>
								)}
							</form.Field>
							<form.Field name="number">
								{(field) => (
									<TextFormField
										field={field}
										label={opening ? "Số hoá đơn gốc" : "Số hoá đơn"}
										required={!opening}
										maxLength={50}
										description={
											opening
												? "Tuỳ chọn."
												: "Ký hiệu và số hoá đơn bắt buộc trước khi ghi sổ."
										}
									/>
								)}
							</form.Field>
						</div>
						<div className="grid gap-4 sm:grid-cols-2">
							<form.Field name="invoice_date">
								{(field) => (
									<TextFormField
										field={field}
										label={dateLabel}
										type="date"
										required
										max={todayVN()}
									/>
								)}
							</form.Field>
							{!credit && (
								<form.Field name="due_date">
									{(field) => (
										<TextFormField
											field={field}
											label="Hạn thanh toán"
											type="date"
										/>
									)}
								</form.Field>
							)}
						</div>
						{!credit && (
							<form.Subscribe selector={(s) => s.values.currency}>
								{(currency) => (
									<div className="grid gap-4 sm:grid-cols-3">
										{opening && (
											<form.Field name="amount">
												{(field) => (
													<TextFormField
														field={field}
														label="Số tiền khách còn nợ"
														required
														inputMode="decimal"
														suffix={currency}
													/>
												)}
											</form.Field>
										)}
										<form.Field name="currency">
											{(field) => (
												<SelectFormField
													field={field}
													label="Loại tiền"
													options={currencyOptions}
													disabled={hasGoods}
													description={
														hasGoods &&
														"Loại tiền theo đơn bán của dòng hàng; xoá hết dòng hàng mới đổi được."
													}
												/>
											)}
										</form.Field>
										{currency === "USD" && (
											<form.Field name="exchange_rate">
												{(field) => (
													<TextFormField
														field={field}
														label="Tỉ giá"
														required
														inputMode="decimal"
														suffix="VND / USD"
													/>
												)}
											</form.Field>
										)}
									</div>
								)}
							</form.Subscribe>
						)}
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
				<CardFooter className="justify-end gap-2">
					<form.Subscribe selector={(s) => s.isSubmitting}>
						{(isSubmitting) => (
							<>
								<Button
									variant="outline"
									disabled={!isDirty || isSubmitting}
									onClick={() => form.reset()}
								>
									Hoàn tác
								</Button>
								<Button
									type="submit"
									disabled={!isDirty || outdated || isSubmitting}
								>
									{isSubmitting && <Spinner />}
									Lưu thay đổi
								</Button>
							</>
						)}
					</form.Subscribe>
				</CardFooter>
			</CardForm>
		</Card>
	);
}
