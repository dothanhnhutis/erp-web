import { useForm } from "@tanstack/react-form";
import { useEffect } from "react";
import * as z from "zod";
import type {
	CustomerReceiptDetail,
	UpdateCustomerReceiptInput,
} from "#/api/customer-receipt-api";
import type { Currency } from "#/api/types";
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
import {
	paymentMethodLabels,
	paymentMethodOptions,
} from "#/features/vendor-payments/constants";
import { useDocBase, useDocSync } from "#/hooks/use-doc-sync";
import { dec } from "#/lib/decimal";
import { applyServerErrors } from "#/lib/form-errors";
import { formatDate, formatMoney, formatNumber, todayVN } from "#/lib/format";
import { normalizeDecimal, sameDecimal } from "#/lib/master-data";
import { useReceiptMutations } from "../hooks";
import { receiptHeaderFields, refineRate } from "../schema";

const toValues = (r: CustomerReceiptDetail | undefined) => ({
	receipt_date: r?.receipt_date ?? todayVN(),
	method: r?.method ?? ("BANK_TRANSFER" as const),
	reference_no: r?.reference_no ?? "",
	currency: (r?.currency ?? "VND") as string,
	exchange_rate: r?.currency === "USD" ? r.exchange_rate : "",
	amount: r?.amount ?? "",
	notes: r?.notes ?? "",
});

type Values = ReturnType<typeof toValues>;

function receiptPatch(value: Values, r: CustomerReceiptDetail) {
	const patch: UpdateCustomerReceiptInput = {};
	if (value.receipt_date !== r.receipt_date)
		patch.receipt_date = value.receipt_date;
	if (value.method !== r.method) patch.method = value.method;
	const reference = value.reference_no.trim();
	if (reference !== (r.reference_no ?? "")) patch.reference_no = reference;
	const notes = value.notes.trim();
	if (notes !== (r.notes ?? "")) patch.notes = notes;
	const amount = normalizeDecimal(value.amount);
	if (!sameDecimal(amount, r.amount)) patch.amount = amount;
	const currency = value.currency as Currency;
	if (currency !== r.currency) patch.currency = currency;
	if (currency === "USD") {
		const rate = normalizeDecimal(value.exchange_rate);
		if (currency !== r.currency || !sameDecimal(rate, r.exchange_rate)) {
			patch.currency = currency;
			patch.exchange_rate = rate;
		}
	}
	return patch;
}

export function CrHeaderForm({
	receipt,
	onDirtyChange,
}: {
	receipt: CustomerReceiptDetail;
	onDirtyChange: (dirty: boolean) => void;
}) {
	const editable =
		usePermission("CUSTOMER_RECEIPT_UPDATE") && receipt.status === "DRAFT";
	const { update } = useReceiptMutations(receipt.id);
	const allocated = receipt.allocated_amount;
	const hasAllocations = receipt.allocations.length > 0;
	const schema = z
		.object({
			...receiptHeaderFields,
			amount: receiptHeaderFields.amount.refine(
				(v) => dec.gte(v, allocated),
				`Số tiền không được nhỏ hơn phần đã phân bổ ${formatMoney(allocated, receipt.currency)}`,
			),
		})
		.superRefine((v, ctx) => refineRate(v, ctx));

	const doc = useDocBase(receipt, toValues);
	const { base } = doc;
	const form = useForm({
		defaultValues: base.values,
		validators: { onSubmit: schema },
		onSubmit: async ({ value, formApi }) => {
			if (!base.doc) return;
			const input = receiptPatch(value, base.doc);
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
				toast.add({ type: "success", title: "Đã cập nhật phiếu thu" });
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});
	const { isDirty, outdated, loadLatest } = useDocSync(form, receipt, doc);
	useEffect(() => onDirtyChange(isDirty), [isDirty, onDirtyChange]);

	if (!editable)
		return (
			<InfoCard
				title="Thông tin phiếu thu"
				items={[
					{ label: "Ngày thu", value: formatDate(receipt.receipt_date) },
					{ label: "Hình thức", value: paymentMethodLabels[receipt.method] },
					{ label: "Số tham chiếu", value: receipt.reference_no },
					{
						label: "Số tiền thu",
						value: formatMoney(receipt.amount, receipt.currency),
					},
					receipt.currency !== "VND" && {
						label: "Tỉ giá",
						value: formatNumber(receipt.exchange_rate),
					},
					receipt.currency !== "VND" && {
						label: "Quy đổi",
						value: formatMoney(receipt.amount_vnd, "VND"),
					},
					{ label: "Ghi chú", value: receipt.notes, wide: true },
				]}
			/>
		);

	return (
		<Card>
			<CardHeader>
				<CardTitle>Thông tin phiếu thu</CardTitle>
			</CardHeader>
			<CardForm onSubmit={() => form.handleSubmit()}>
				<CardContent>
					<FieldGroup>
						{outdated && (
							<OutdatedNotice
								updatedAt={receipt.updated_at}
								onLoadLatest={loadLatest}
							/>
						)}
						<div className="grid gap-4 sm:grid-cols-3">
							<form.Field name="receipt_date">
								{(field) => (
									<TextFormField
										field={field}
										label="Ngày thu"
										type="date"
										required
										max={todayVN()}
									/>
								)}
							</form.Field>
							<form.Field name="method">
								{(field) => (
									<SelectFormField
										field={field}
										label="Hình thức"
										required
										options={paymentMethodOptions}
									/>
								)}
							</form.Field>
							<form.Field name="reference_no">
								{(field) => (
									<TextFormField
										field={field}
										label="Số tham chiếu"
										maxLength={100}
									/>
								)}
							</form.Field>
						</div>
						<form.Subscribe selector={(s) => s.values.currency}>
							{(currency) => (
								<div className="grid gap-4 sm:grid-cols-3">
									<form.Field name="amount">
										{(field) => (
											<TextFormField
												field={field}
												label="Số tiền thu"
												required
												inputMode="decimal"
												suffix={currency}
											/>
										)}
									</form.Field>
									<form.Field name="currency">
										{(field) => (
											<SelectFormField
												field={field}
												label="Loại tiền"
												options={currencyOptions}
												disabled={hasAllocations}
												description={
													hasAllocations &&
													"Bỏ hết phân bổ trước khi đổi loại tiền."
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
