import { useForm } from "@tanstack/react-form";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import * as z from "zod";
import type { VendorRef } from "#/api/stock-types";
import type { Currency } from "#/api/types";
import type { PaymentMethod } from "#/api/vendor-payment-api";
import { CardForm } from "#/components/common/card-form";
import {
	FormField,
	SelectFormField,
	TextareaFormField,
	TextFormField,
} from "#/components/common/form-fields";
import { LoadError } from "#/components/common/load-error";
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
import { Skeleton } from "#/components/ui/skeleton";
import { Spinner } from "#/components/ui/spinner";
import { toast } from "#/components/ui/toast";
import { currencyOptions } from "#/features/purchase-orders/constants";
import { VendorCombobox } from "#/features/vendors/components/vendor-combobox";
import { dec } from "#/lib/decimal";
import { applyServerErrors } from "#/lib/form-errors";
import { formatMoney, todayVN } from "#/lib/format";
import { isValidDecimal, normalizeDecimal } from "#/lib/master-data";
import {
	type AllocationDrafts,
	allocatedTotal,
	allocationError,
	allocationInputs,
	allocationRows,
	type OpenInvoice,
} from "../allocations";
import { AMOUNT_LIMIT, paymentMethodOptions } from "../constants";
import { useCreatePayment } from "../hooks";
import { openInvoicesQueryOptions } from "../queries";
import { paymentHeaderFields, refinePaymentRate } from "../schema";
import { AllocationPicker } from "./allocation-picker";

const schema = z
	.object({
		vendor: z
			.custom<VendorRef | null>()
			.refine((v) => !!v, "Vui lòng chọn nhà cung cấp"),
		...paymentHeaderFields,
		drafts: z.custom<AllocationDrafts>(),
	})
	.superRefine(refinePaymentRate);

const validAmount = (amount: string) =>
	isValidDecimal(amount, AMOUNT_LIMIT) ? normalizeDecimal(amount) : undefined;

export function VpCreateForm({
	initialVendor,
	initialCurrency = "VND",
	initialInvoice,
}: {
	initialVendor?: VendorRef;
	initialCurrency?: Currency;
	initialInvoice?: OpenInvoice;
}) {
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const create = useCreatePayment();

	const form = useForm({
		defaultValues: {
			vendor: (initialVendor ?? null) as VendorRef | null,
			payment_date: todayVN(),
			method: "BANK_TRANSFER" as PaymentMethod,
			reference_no: "",
			currency: initialCurrency as string,
			exchange_rate: "",
			amount: initialInvoice?.outstanding_amount ?? "",
			notes: "",
			drafts: (initialInvoice
				? { [initialInvoice.id]: initialInvoice.outstanding_amount }
				: {}) as AllocationDrafts,
		},
		validators: { onSubmit: schema },
		onSubmit: async ({ value }) => {
			const currency = value.currency as Currency;
			try {
				const { data } = await create.mutateAsync({
					vendor_id: (value.vendor as VendorRef).id,
					payment_date: value.payment_date,
					method: value.method,
					reference_no: value.reference_no.trim() || undefined,
					currency,
					exchange_rate:
						currency === "USD"
							? normalizeDecimal(value.exchange_rate)
							: undefined,
					amount: normalizeDecimal(value.amount),
					notes: value.notes.trim() || undefined,
					allocations: allocationInputs(value.drafts),
				});
				toast.add({
					type: "success",
					title: `Đã tạo phiếu chi ${data.payment_number}`,
					description: "Kiểm tra lại rồi gửi duyệt.",
				});
				await navigate({
					to: "/vendor-payments/$paymentId",
					params: { paymentId: data.id },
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
				<CardTitle>Thông tin phiếu chi</CardTitle>
				<CardDescription>
					Công nợ chỉ giảm khi phiếu được duyệt. Phần chưa phân bổ vào hoá đơn
					là tiền trả trước cho nhà cung cấp.
				</CardDescription>
			</CardHeader>
			<CardForm onSubmit={() => form.handleSubmit()}>
				<CardContent>
					<FieldGroup>
						<form.Field
							name="vendor"
							listeners={{ onChange: () => form.setFieldValue("drafts", {}) }}
						>
							{(field) => (
								<FormField field={field} label="Nhà cung cấp" required>
									<VendorCombobox
										id={field.name}
										value={field.state.value}
										onChange={field.handleChange}
										activeOnly={false}
										invalid={field.state.meta.errors.length > 0}
									/>
								</FormField>
							)}
						</form.Field>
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
										placeholder="Số UNC, số phiếu chi giấy..."
									/>
								)}
							</form.Field>
						</div>
						<form.Subscribe selector={(s) => s.values.currency}>
							{(currency) => (
								<div className="grid gap-4 sm:grid-cols-2">
									<form.Field
										name="currency"
										listeners={{
											onChange: () => form.setFieldValue("drafts", {}),
										}}
									>
										{(field) => (
											<SelectFormField
												field={field}
												label="Loại tiền"
												options={currencyOptions}
												description="Phải trùng loại tiền của hoá đơn được trả."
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
													placeholder="VD: 25400"
													suffix="VND / USD"
												/>
											)}
										</form.Field>
									)}
								</div>
							)}
						</form.Subscribe>
						<form.Subscribe
							selector={(s) => [s.values.currency, s.values.drafts] as const}
						>
							{([currency, drafts]) => {
								const total = allocatedTotal(drafts);
								return (
									<form.Field name="amount">
										{(field) => (
											<TextFormField
												field={field}
												label="Số tiền chi"
												required
												inputMode="decimal"
												suffix={currency}
												description={
													dec.sign(total) > 0 &&
													dec.cmp(total, field.state.value) !== 0 && (
														<Button
															type="button"
															variant="link"
															size="sm"
															className="h-auto p-0 text-xs"
															onClick={() => field.handleChange(total)}
														>
															Lấy bằng tổng phân bổ{" "}
															{formatMoney(total, currency)}
														</Button>
													)
												}
											/>
										)}
									</form.Field>
								);
							}}
						</form.Subscribe>

						<form.Subscribe
							selector={(s) =>
								[
									s.values.vendor?.id,
									s.values.currency as Currency,
									s.values.amount,
								] as const
							}
						>
							{([vendorId, currency, amount]) => (
								<form.Field
									name="drafts"
									validators={{
										onSubmit: ({ value }) => {
											const open = queryClient.getQueryData(
												openInvoicesQueryOptions(vendorId ?? "", currency)
													.queryKey,
											);
											return (
												allocationError(
													allocationRows(open?.items ?? [], value),
													value,
													validAmount(amount),
												) ?? undefined
											);
										},
									}}
								>
									{(field) => (
										<FormField field={field} label="Trả cho hoá đơn">
											<VendorOpenInvoices
												vendorId={vendorId}
												currency={currency}
												available={validAmount(amount)}
												drafts={field.state.value}
												onChange={field.handleChange}
											/>
										</FormField>
									)}
								</form.Field>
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
								Tạo phiếu chi nháp
							</Button>
						)}
					</form.Subscribe>
				</CardFooter>
			</CardForm>
		</Card>
	);
}

function VendorOpenInvoices({
	vendorId,
	currency,
	available,
	drafts,
	onChange,
}: {
	vendorId: string | undefined;
	currency: Currency;
	available: string | undefined;
	drafts: AllocationDrafts;
	onChange: (drafts: AllocationDrafts) => void;
}) {
	const open = useQuery({
		...openInvoicesQueryOptions(vendorId ?? "", currency),
		enabled: !!vendorId,
	});
	if (!vendorId)
		return (
			<p className="text-sm text-muted-foreground">Chọn nhà cung cấp trước.</p>
		);
	if (open.isPending) return <Skeleton className="h-24 w-full rounded-2xl" />;
	if (!open.data)
		return (
			<LoadError
				error={open.error}
				fallback="Không tải được hoá đơn còn nợ"
				onRetry={() => open.refetch()}
			/>
		);
	return (
		<AllocationPicker
			invoices={open.data.items}
			truncated={open.data.pagination.total > open.data.items.length}
			currency={currency}
			available={available}
			drafts={drafts}
			onChange={onChange}
			emptyMessage={`Không còn hoá đơn ${currency} nào chưa trả. Toàn bộ số tiền là trả trước.`}
		/>
	);
}
