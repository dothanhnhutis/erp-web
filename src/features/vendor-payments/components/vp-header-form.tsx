import { useForm } from "@tanstack/react-form";
import { useEffect } from "react";
import * as z from "zod";
import type { Currency } from "#/api/types";
import type {
	UpdateVendorPaymentInput,
	VendorPaymentDetail,
} from "#/api/vendor-payment-api";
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
import { dec } from "#/lib/decimal";
import { applyServerErrors } from "#/lib/form-errors";
import { formatDate, formatMoney, formatNumber, todayVN } from "#/lib/format";
import { normalizeDecimal, sameDecimal } from "#/lib/master-data";
import { paymentMethodLabels, paymentMethodOptions } from "../constants";
import { usePaymentMutations } from "../hooks";
import { paymentHeaderFields, refinePaymentRate } from "../schema";

const toValues = (p: VendorPaymentDetail | undefined) => ({
	payment_date: p?.payment_date ?? todayVN(),
	method: p?.method ?? ("BANK_TRANSFER" as const),
	reference_no: p?.reference_no ?? "",
	currency: (p?.currency ?? "VND") as string,
	exchange_rate: p?.currency === "USD" ? p.exchange_rate : "",
	amount: p?.amount ?? "",
	notes: p?.notes ?? "",
});

type Values = ReturnType<typeof toValues>;

function toPatch(value: Values, p: VendorPaymentDetail) {
	const patch: UpdateVendorPaymentInput = {};
	if (value.payment_date !== p.payment_date)
		patch.payment_date = value.payment_date;
	if (value.method !== p.method) patch.method = value.method;
	const reference = value.reference_no.trim();
	if (reference !== (p.reference_no ?? "")) patch.reference_no = reference;
	const notes = value.notes.trim();
	if (notes !== (p.notes ?? "")) patch.notes = notes;
	const amount = normalizeDecimal(value.amount);
	if (!sameDecimal(amount, p.amount)) patch.amount = amount;
	const currency = value.currency as Currency;
	if (currency !== p.currency) patch.currency = currency;
	if (currency === "USD") {
		const rate = normalizeDecimal(value.exchange_rate);
		if (currency !== p.currency || !sameDecimal(rate, p.exchange_rate)) {
			patch.currency = currency;
			patch.exchange_rate = rate;
		}
	}
	return patch;
}

export function VpHeaderForm({
	payment,
	onDirtyChange,
}: {
	payment: VendorPaymentDetail;
	onDirtyChange: (dirty: boolean) => void;
}) {
	const editable =
		usePermission("VENDOR_PAYMENT_UPDATE") && payment.status === "DRAFT";
	const { update } = usePaymentMutations(payment.id);
	const allocated = payment.allocated_amount;
	const hasAllocations = payment.allocations.length > 0;
	const schema = z
		.object({
			...paymentHeaderFields,
			amount: paymentHeaderFields.amount.refine(
				(v) => dec.gte(v, allocated),
				`Số tiền không được nhỏ hơn phần đã phân bổ ${formatMoney(allocated, payment.currency)}`,
			),
		})
		.superRefine(refinePaymentRate);

	const doc = useDocBase(payment, toValues);
	const { base } = doc;
	const form = useForm({
		defaultValues: base.values,
		validators: { onSubmit: schema },
		onSubmit: async ({ value, formApi }) => {
			if (!base.doc) return;
			const input = toPatch(value, base.doc);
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
				toast.add({ type: "success", title: "Đã cập nhật phiếu chi" });
			} catch (error) {
				applyServerErrors(form, error);
			}
		},
	});
	const { isDirty, outdated, loadLatest } = useDocSync(form, payment, doc);
	useEffect(() => onDirtyChange(isDirty), [isDirty, onDirtyChange]);

	if (!editable)
		return (
			<InfoCard
				title="Thông tin phiếu chi"
				items={[
					{ label: "Ngày chi", value: formatDate(payment.payment_date) },
					{ label: "Hình thức", value: paymentMethodLabels[payment.method] },
					{ label: "Số tham chiếu", value: payment.reference_no },
					{
						label: "Số tiền chi",
						value: formatMoney(payment.amount, payment.currency),
					},
					payment.currency !== "VND" && {
						label: "Tỉ giá",
						value: formatNumber(payment.exchange_rate),
					},
					payment.currency !== "VND" && {
						label: "Quy đổi",
						value: formatMoney(payment.amount_vnd, "VND"),
					},
					{ label: "Ghi chú", value: payment.notes, wide: true },
				]}
			/>
		);

	return (
		<Card>
			<CardHeader>
				<CardTitle>Thông tin phiếu chi</CardTitle>
			</CardHeader>
			<CardForm onSubmit={() => form.handleSubmit()}>
				<CardContent>
					<FieldGroup>
						{outdated && (
							<OutdatedNotice
								updatedAt={payment.updated_at}
								onLoadLatest={loadLatest}
							/>
						)}
						<div className="grid gap-4 sm:grid-cols-3">
							<form.Field name="payment_date">
								{(field) => (
									<TextFormField
										field={field}
										label="Ngày chi"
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
												label="Số tiền chi"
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
